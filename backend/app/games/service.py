"""A family's games: who they're shared with, and who may have what's inside."""

from collections.abc import Set
from typing import Any
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import ARRAY, Select, Uuid, delete, exists, func, or_, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app import clock
from app.access.service import Actor
from app.children.models import Child
from app.children.service import ChildNotFoundError, lock_family
from app.games.content import (
    GameContent,
    check_changed,
    check_content,
    questions,
    read_content,
)
from app.games.models import Game, GameGoal, Round, Share
from app.games.samples import NewGame, Sample
from app.games.schemas import GoalOut, OpenGame, ParentsGame
from app.making.checkers import is_about_facts
from app.making.models import Build
from app.syllabus.models import Objective
from app.syllabus.service import goals_for_games
from app.voice.words import words_in

LISTEN_UP_TO_YEAR = 2


def is_for_listening(year: int) -> bool:
    """A child this young may not read yet, so the game reads every word aloud (GAME-7)."""
    return year <= LISTEN_UP_TO_YEAR


class GameNotFoundError(HTTPException):
    """It isn't theirs, or it doesn't exist. The reply is the same, so nobody can tell which."""

    def __init__(self) -> None:
        super().__init__(status.HTTP_404_NOT_FOUND, "We can't find that game.")


class GoalError(Exception):
    """A question without a goal, or one with a goal that isn't in the list (CURR-10)."""


class SharingChangedError(HTTPException):
    """The other parent, or another device, was first. This person hasn't seen that yet."""

    def __init__(self) -> None:
        detail = "Someone changed this a moment ago. Look again, then choose."
        super().__init__(status.HTTP_409_CONFLICT, detail)


# The database picks the type out by itself, so a list doesn't load every game's content.
GAME_TYPE = Game.content["type"].astext.label("type")

_SHARED_WITH = func.array(
    select(Share.child_id)
    .join(Child, Child.id == Share.child_id)
    .where(Share.game_id == Game.id)
    .order_by(Child.created_at, Child.id)
    .correlate(Game)
    .scalar_subquery(),
    type_=ARRAY(Uuid),
).label("shared_with")


def _games_of(parent_id: UUID) -> Select[*tuple[Any, ...]]:
    """Every parent's question about games starts here, so it can only reach their own."""
    facts = (Game.id, Game.title, GAME_TYPE, Game.subject, Game.year, Game.level, _SHARED_WITH)
    return select(*facts).where(Game.parent_id == parent_id)


async def add_game(db: AsyncSession, parent_id: UUID, details: NewGame) -> Game:
    """Add a game without committing. Each question needs a goal of its year and subject."""
    if not all(it.goal for it in questions(details.content)):
        raise GoalError
    check_content(details.content.model_dump(mode="json"))
    return await _store(db, parent_id, details)


async def add_sample(db: AsyncSession, parent_id: UUID, sample: Sample) -> Game:
    """Add one of our own games without committing. Some of its questions may have no goal.

    It may be as long as games were before D-32.
    """
    return await _store(db, parent_id, sample)


async def _store(db: AsyncSession, parent_id: UUID, details: NewGame) -> Game:
    content = details.content.model_dump(mode="json")
    # It must be right, and what we store must be readable.
    codes = {it.goal for it in questions(check_changed(content)) if it.goal}
    offered = await goals_for_games(db, details.subject, details.year) if codes else {}
    if not codes <= offered.keys():
        raise GoalError
    game = Game(parent_id=parent_id, content=content, **details.model_dump(exclude={"content"}))
    db.add(game)
    await db.flush()
    db.add_all(GameGoal(game_id=game.id, objective_id=offered[code].id) for code in codes)
    await db.flush()
    return game


async def list_games(db: AsyncSession, parent_id: UUID) -> list[ParentsGame]:
    """Newest first."""
    newest_first = _games_of(parent_id).order_by(Game.created_at.desc(), Game.id)
    return [ParentsGame.model_validate(row) for row in await db.execute(newest_first)]


async def find_game(db: AsyncSession, parent_id: UUID, game_id: UUID) -> ParentsGame:
    row = (await db.execute(_games_of(parent_id).where(Game.id == game_id))).one_or_none()
    if row is None:
        raise GameNotFoundError
    return ParentsGame.model_validate(row)


async def open_game(db: AsyncSession, parent: Actor, game_id: UUID) -> OpenGame:
    """The same facts as in the list, what's inside, and what it was made for."""
    game = await find_game(db, parent.parent_id, game_id)
    content = await content_for_player(db, parent, game_id)
    prompt = await db.scalar(select(Build.prompt).where(Build.game_id == game_id))
    goals = await db.execute(
        select(Objective.code, Objective.words)
        .join(GameGoal, GameGoal.objective_id == Objective.id)
        .where(GameGoal.game_id == game_id)
        .order_by(Objective.position)
    )
    return OpenGame(
        **game.model_dump(),
        listen=is_for_listening(game.year),
        content=content,
        prompt=prompt or None,
        read_first=prompt is not None and is_about_facts(game.subject),
        goals=[GoalOut.model_validate(it) for it in goals],
    )


async def delete_game(db: AsyncSession, parent_id: UUID, game_id: UUID) -> frozenset[str]:
    """Delete a game, its shares and its rounds, and the prompt it was made from (D-26).

    Its build stays, without the prompt: deleting a game doesn't give a new one. Returns the words
    it had, because their sounds can go too.
    """
    await lock_family(db, parent_id)
    await find_game(db, parent_id, game_id)
    await db.execute(update(Build).where(Build.game_id == game_id).values(prompt=""))
    theirs = delete(Game).where(Game.id == game_id, Game.parent_id == parent_id)
    [content] = await db.scalars(theirs.returning(Game.content))
    await db.commit()
    return words_in(read_content(content))


async def share_game(
    db: AsyncSession, parent_id: UUID, game_id: UUID, child_ids: Set[UUID], instead_of: Set[UUID]
) -> ParentsGame:
    """Share a game with exactly these children. An empty set unshares it.

    A parent on another device waits here. Then theirs only counts if they've seen the first one's.
    """
    await lock_family(db, parent_id)
    has_it = set((await find_game(db, parent_id, game_id)).shared_with)
    await _hold(db, parent_id, child_ids)
    # Asking for what's already so is fine: the reply to the first time may have been lost.
    if has_it not in (instead_of, child_ids):
        raise SharingChangedError
    await db.execute(
        delete(Share).where(Share.game_id == game_id, Share.child_id.not_in(child_ids))
    )
    await _give(db, game_id, child_ids)
    game = await find_game(db, parent_id, game_id)
    await db.commit()
    return game


async def share_too(db: AsyncSession, parent_id: UUID, game_id: UUID, child_ids: Set[UUID]) -> None:
    """Share a family's game with these children too, and take it from nobody.

    Lock the family first, and commit afterwards.
    """
    await _hold(db, parent_id, child_ids)
    await _give(db, game_id, child_ids)


async def _hold(db: AsyncSession, parent_id: UUID, child_ids: Set[UUID]) -> None:
    """Lock the family's children, so none can be deleted before we've finished."""
    ours = select(Child.id).where(Child.parent_id == parent_id)
    family = (await db.scalars(ours.with_for_update(read=True, key_share=True))).all()
    if not child_ids <= set(family):
        raise ChildNotFoundError


async def _give(db: AsyncSession, game_id: UUID, child_ids: Set[UUID]) -> None:
    if child_ids:
        shares = [
            {"game_id": game_id, "child_id": it, "shared_at": clock.now()} for it in child_ids
        ]
        # Whoever has it already keeps the date they got it.
        await db.execute(insert(Share).values(shares).on_conflict_do_nothing())


async def content_for_player(db: AsyncSession, player: Actor, game_id: UUID) -> GameContent:
    """What's inside a game, for its parent, or for a child who may play it.

    That's a child it's shared with, or one who has started a round: the parent may unshare it
    half-way, and the round goes on (SHARE-6).
    """
    question = select(Game.content).where(Game.id == game_id, Game.parent_id == player.parent_id)
    if player.role != "parent":
        # On a device where nobody has said who they are, there's no child, so nothing matches.
        shared = exists().where(Share.game_id == Game.id, Share.child_id == player.child_id)
        started = exists().where(Round.game_id == Game.id, Round.child_id == player.child_id)
        question = question.where(or_(shared, started))
    content = await db.scalar(question)
    if content is None:
        raise GameNotFoundError
    return read_content(content)
