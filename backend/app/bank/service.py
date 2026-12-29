"""What parents find in the Games bank, and the copy that a family takes (BANK-1 to BANK-8)."""

from collections import defaultdict
from collections.abc import Iterator, Sequence, Set
from math import ceil
from typing import Any, get_args
from uuid import UUID, uuid4

from fastapi import HTTPException, status
from sqlalchemy import (
    ColumnElement,
    Select,
    and_,
    case,
    exists,
    false,
    func,
    or_,
    select,
    tuple_,
)
from sqlalchemy.ext.asyncio import AsyncSession

from app.bank.models import BankGame, BankGameGoal
from app.bank.schemas import BankGameOut, BankPage, BankSearch, OpenBankGame
from app.children.models import Child
from app.children.service import ChildNotFoundError, lock_family
from app.games.content import GameContent, read_content
from app.games.models import Game
from app.games.rounds import to_play
from app.games.samples import Level, NewGame
from app.games.schemas import GameToPlay, GoalOut
from app.games.service import add_game, share_too
from app.progress.service import read_progress
from app.syllabus.models import Objective, SyllabusEdition
from app.syllabus.service import offered_subjects
from app.values import Subject

GAMES_ON_A_PAGE = 12


class NotInBankError(HTTPException):
    """It's retired, its subject is switched off, or it was never there."""

    def __init__(self) -> None:
        detail = "This game isn't in the Games bank any more. Choose another one."
        super().__init__(status.HTTP_404_NOT_FOUND, detail)


# The database counts the questions, so a list doesn't load every game's content.
_QUESTIONS = func.jsonb_array_length(
    func.coalesce(BankGame.content["items"], BankGame.content["pairs"])
)
_SUBJECTS = case({it: n for n, it in enumerate(get_args(Subject))}, value=BankGame.subject)
_LEVELS = case({it: n for n, it in enumerate(get_args(Level))}, value=BankGame.level)
# The order of one subject. The ID only makes sure that it's the same from page to page.
_IN_ITS_SUBJECT = (BankGame.topic_position, _LEVELS, BankGame.title, BankGame.year, BankGame.id)


def _can_be_found() -> ColumnElement[bool]:
    offered = select(SyllabusEdition.subject).where(SyllabusEdition.offered)
    return and_(~BankGame.retired, BankGame.subject.in_(offered))


def _games_for(parent_id: UUID, good_now: ColumnElement[bool]) -> Select[*tuple[Any, ...]]:
    """Every question about the bank starts here, so it only ever tells of this family's copies."""
    return (
        select(
            BankGame.id,
            BankGame.title,
            BankGame.content["type"].astext.label("type"),
            BankGame.subject,
            BankGame.year,
            BankGame.level,
            BankGame.topic,
            _QUESTIONS.label("questions"),
            Game.id.label("yours"),
            good_now.label("good_now"),
        )
        # A family has one copy at most, so this never makes two rows.
        .outerjoin(Game, and_(Game.bank_game_id == BankGame.id, Game.parent_id == parent_id))
        .where(_can_be_found())
    )


async def list_games(db: AsyncSession, parent_id: UUID, asked: BankSearch) -> BankPage:
    """What's good for the child now, and then the rest. In both the subjects take turns, so a
    parent sees at once which ones there are. Each is in the order of the syllabus: topic, level,
    title."""
    good_now = await _is_good_now(db, parent_id, asked.child_id)
    found = _games_for(parent_id, good_now).where(*_asked_for(asked))
    total = await db.scalar(select(func.count()).select_from(found.subquery())) or 0
    pages = max(1, ceil(total / GAMES_ON_A_PAGE))
    page = min(asked.page, pages)
    turn = func.row_number().over(
        partition_by=(good_now, BankGame.subject), order_by=_IN_ITS_SUBJECT
    )
    in_order = found.order_by(good_now.label("good_now").desc(), turn, _SUBJECTS)
    rows = await db.execute(in_order.limit(GAMES_ON_A_PAGE).offset((page - 1) * GAMES_ON_A_PAGE))
    on_page = rows.all()
    goals = await _goals_of(db, [it.id for it in on_page])
    games = [
        BankGameOut.model_validate({**it._mapping, "goals": goals.get(it.id, [])}) for it in on_page
    ]
    return BankPage(games=games, page=page, pages=pages, total=total)


def _asked_for(asked: BankSearch) -> Iterator[ColumnElement[bool]]:
    if asked.year:
        yield BankGame.year == asked.year
    if asked.subject:
        yield BankGame.subject == asked.subject
    if asked.level:
        yield BankGame.level == asked.level
    for word in asked.search.split():
        # Each word somewhere, in any order. `autoescape` makes % and _ ordinary letters.
        yield or_(
            BankGame.title.icontains(word, autoescape=True),
            BankGame.topic.icontains(word, autoescape=True),
            _has_a_goal(Objective.words.icontains(word, autoescape=True)),
        )


def _has_a_goal(which: ColumnElement[bool]) -> ColumnElement[bool]:
    return (
        exists()
        .where(
            BankGameGoal.bank_game_id == BankGame.id,
            BankGameGoal.objective_id == Objective.id,
            which,
        )
        .correlate(BankGame)
    )


async def _is_good_now(
    db: AsyncSession, parent_id: UUID, child_id: UUID | None
) -> ColumnElement[bool]:
    """A game of the child's year, with a goal they haven't practised or are still practising
    (BANK-4). Without a child, no game is."""
    if child_id is None:
        return false()
    theirs = select(Child.year).where(Child.id == child_id, Child.parent_id == parent_id)
    year = await db.scalar(theirs)
    if year is None:
        raise ChildNotFoundError
    # Two subjects may use the same code for different goals.
    doing_well = [
        (subject, it.code)
        for subject in await offered_subjects(db)
        for it in await read_progress(db, parent_id, child_id, subject)
        if it.state == "doing_well"
    ]
    not_yet = tuple_(BankGame.subject, Objective.code).not_in(doing_well)
    return and_(BankGame.year == year, _has_a_goal(not_yet))


async def _goals_of(db: AsyncSession, game_ids: Sequence[UUID]) -> dict[UUID, list[GoalOut]]:
    """Of a whole page at once, each in the order of the syllabus."""
    found = await db.execute(
        select(BankGameGoal.bank_game_id, Objective.code, Objective.words)
        .join(Objective, Objective.id == BankGameGoal.objective_id)
        .where(BankGameGoal.bank_game_id.in_(game_ids))
        .order_by(Objective.position)
    )
    goals: dict[UUID, list[GoalOut]] = defaultdict(list)
    for it in found:
        goals[it.bank_game_id].append(GoalOut.model_validate(it))
    return goals


async def open_game(
    db: AsyncSession, parent_id: UUID, game_id: UUID, child_id: UUID | None
) -> OpenBankGame:
    """The same facts as in the list, and what's inside."""
    good_now = await _is_good_now(db, parent_id, child_id)
    this_one = _games_for(parent_id, good_now).where(BankGame.id == game_id)
    row = (await db.execute(this_one.add_columns(BankGame.content))).one_or_none()
    if row is None:
        raise NotInBankError
    goals = await _goals_of(db, [game_id])
    return OpenBankGame.model_validate({**row._mapping, "goals": goals.get(game_id, [])})


async def try_round(db: AsyncSession, game_id: UUID) -> GameToPlay:
    """What a child would get. Nothing is saved, so each time it's a round of its own."""
    game = await _find(db, game_id)
    return to_play(game, uuid4(), game.year)


async def content_to_try(db: AsyncSession, game_id: UUID) -> GameContent:
    """What's inside, for the voice. Only call it for a parent (BANK-8)."""
    return read_content((await _find(db, game_id)).content)


async def _find(db: AsyncSession, game_id: UUID) -> BankGame:
    game = await db.scalar(select(BankGame).where(BankGame.id == game_id, _can_be_found()))
    if game is None:
        raise NotInBankError
    return game


async def copy_game(
    db: AsyncSession, parent_id: UUID, bank_game_id: UUID, child_ids: Set[UUID]
) -> tuple[UUID, bool]:
    """The family's own copy, for these children too. The second time it's the one they have.

    Returns its ID, and whether it's new. It's no build, so it isn't one of their ten (COST-1).
    """
    # The same family asking twice waits here, and then finds its copy.
    await lock_family(db, parent_id)
    theirs = select(Game.id).where(Game.parent_id == parent_id, Game.bank_game_id == bank_game_id)
    known = await db.scalar(theirs)
    game_id = known or await _new_copy(db, parent_id, bank_game_id)
    await share_too(db, parent_id, game_id, child_ids)
    await db.commit()
    return game_id, known is None


async def _new_copy(db: AsyncSession, parent_id: UUID, bank_game_id: UUID) -> UUID:
    # While a server loads the bank, this waits and then gets the game as it is after that.
    ready_made = await db.scalar(
        select(BankGame)
        .where(BankGame.id == bank_game_id, _can_be_found())
        .with_for_update(read=True, of=BankGame)
    )
    if ready_made is None:
        raise NotInBankError
    details = NewGame.model_validate({it: getattr(ready_made, it) for it in NewGame.model_fields})
    game = await add_game(db, parent_id, details)
    game.bank_game_id = ready_made.id
    return game.id
