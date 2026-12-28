"""A child's side of games: the ones shared with them, the rounds they play and their stars."""

from collections import Counter
from collections.abc import Mapping
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app import clock
from app.children.models import Child
from app.games.content import GameContent, questions, read_content, without_goals
from app.games.models import Game, GameGoal, Round, Share
from app.games.schemas import ChildsGame, GameToPlay, Result
from app.games.service import GAME_TYPE, GameNotFoundError, is_for_listening
from app.games.stars import stars_for
from app.progress.models import GoalPlay
from app.syllabus.models import Objective


class WrongItemsError(Exception):
    """The tries aren't for exactly the items in this game."""


async def games_for_child(db: AsyncSession, child_id: UUID) -> list[ChildsGame]:
    """New games first, then the ones shared last (CHILD-3)."""
    # Only a finished round has stars.
    best = (
        select(func.max(Round.stars))
        .where(Round.game_id == Game.id, Round.child_id == child_id)
        .correlate(Game)
        .scalar_subquery()
    )
    is_new = best.is_(None)
    found = await db.execute(
        select(
            Game.id,
            Game.title,
            GAME_TYPE,
            Game.subject,
            Game.level,
            is_new.label("is_new"),
            best.label("best_stars"),
        )
        .join(Share, Share.game_id == Game.id)
        .where(Share.child_id == child_id)
        .order_by(is_new.desc(), Share.shared_at.desc(), Game.id)
    )
    return [ChildsGame.model_validate(row) for row in found]


async def start_round(
    db: AsyncSession, child_id: UUID, game_id: UUID, round_id: UUID
) -> GameToPlay:
    """Start a round of a game that's shared with this child now. Asking again is safe."""
    # Nobody can unshare the game or delete the child until we've finished. They're locked in the
    # order that deleting a family uses, so the two can't end up waiting for each other.
    found = await db.execute(
        select(Child.year, Game)
        .join(Share, Share.child_id == Child.id)
        .join(Game, Game.id == Share.game_id)
        .where(Child.id == child_id, Game.id == game_id)
        .with_for_update(read=True, key_share=True, of=[Child, Game, Share])
    )
    child_year, game = found.one_or_none() or (None, None)
    if child_year is None or game is None:
        raise GameNotFoundError
    await db.execute(
        insert(Round)
        .values(id=round_id, game_id=game_id, child_id=child_id, started_at=clock.now())
        .on_conflict_do_nothing(index_elements=[Round.id])
    )
    theirs = select(Round.id).where(
        Round.id == round_id, Round.game_id == game_id, Round.child_id == child_id
    )
    if await db.scalar(theirs) is None:
        # Another child or another game has this ID.
        raise GameNotFoundError
    await db.commit()
    content = without_goals(read_content(game.content))
    return GameToPlay(
        id=game.id,
        title=game.title,
        type=content.type,
        subject=game.subject,
        level=game.level,
        listen=is_for_listening(min(child_year, game.year)),
        content=content,
    )


async def finish_round(
    db: AsyncSession, child_id: UUID, round_id: UUID, tries: Mapping[str, int]
) -> Result:
    """Work out the stars. Only the first time counts, and later ones get that result again.

    The game may have been unshared meanwhile (SHARE-6).
    """
    # Nobody can delete the child until we've finished. They come before the round, as they do when
    # a family is deleted, so the two can't end up waiting for each other.
    this_child = select(Child.id).where(Child.id == child_id)
    await db.execute(this_child.with_for_update(read=True, key_share=True))
    found = await db.execute(
        select(Round, Game.content)
        .join(Game, Game.id == Round.game_id)
        .where(Round.id == round_id, Round.child_id == child_id)
        .with_for_update(of=Round)
    )
    played, content = found.one_or_none() or (None, None)
    if played is None or content is None:
        raise GameNotFoundError
    game = read_content(content)
    if tries.keys() != {it.id for it in questions(game)}:
        raise WrongItemsError
    if played.finished_at is None:
        played.finished_at = clock.now()
        played.first_time_right = sum(number == 1 for number in tries.values())
        played.items = len(tries)
        played.stars = stars_for(played.first_time_right, played.items)
        db.add_all(await _goals_played(db, played, game, tries))
        await db.flush()
    best = await db.scalar(
        select(func.max(Round.stars)).where(
            Round.game_id == played.game_id, Round.child_id == child_id
        )
    )
    await db.commit()
    return Result.model_validate({"stars": played.stars, "best_stars": best})


async def _goals_played(
    db: AsyncSession, played: Round, game: GameContent, tries: Mapping[str, int]
) -> list[GoalPlay]:
    """How many were asked for each goal, and how many of those were right first time."""
    asked = Counter(it.goal for it in questions(game) if it.goal)
    right = Counter(it.goal for it in questions(game) if it.goal and tries[it.id] == 1)
    goals = await db.execute(
        select(Objective.code, Objective.id)
        .join(GameGoal, GameGoal.objective_id == Objective.id)
        .where(GameGoal.game_id == played.game_id, Objective.code.in_(asked))
    )
    return [
        GoalPlay(
            round_id=played.id,
            objective_id=objective_id,
            child_id=played.child_id,
            # A result can arrive days later, when the tablet has internet again. By then the child
            # may have played on, and this is still the older play.
            played_at=played.started_at,
            asked=asked[code],
            got_right=right[code],
        )
        for code, objective_id in goals
    ]
