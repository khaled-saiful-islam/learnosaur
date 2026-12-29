"""A parent starts a build, asks how it goes, and has ten games and 30 tries a day (COST-1)."""

from collections.abc import Iterable
from datetime import datetime, timedelta
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app import clock
from app.children.service import list_children, lock_family
from app.games.service import find_game
from app.making import limits
from app.making.kinds import KINDS
from app.making.models import Build, is_idea
from app.making.names import without_names
from app.making.not_yet import YEARS_AHEAD
from app.making.parts import Failed, Goal, Wish
from app.making.running import RUNNING, Job, give_up, is_lost, is_running
from app.making.schemas import BuildOut, Left, NewBuild
from app.syllabus.models import Objective
from app.syllabus.service import (
    NoListError,
    goals_for_games,
    learnt_a_year_later,
    offered_subjects,
)
from app.values import Subject


class BuildNotFoundError(HTTPException):
    """It isn't theirs, it doesn't exist, or its game was deleted. The reply is always the same."""

    def __init__(self) -> None:
        super().__init__(status.HTTP_404_NOT_FOUND, "We can't find that game.")


class ClosedSubjectError(HTTPException):
    """Its subject isn't offered any more. The game can still be played, shared and deleted."""

    def __init__(self) -> None:
        detail = "You can't change questions in this subject just now. The game itself still works."
        super().__init__(status.HTTP_404_NOT_FOUND, detail)


class UnknownGoalsError(Exception):
    """A goal that isn't in the list for this year and subject, or that a game can't practise."""


class UnknownKindError(Exception):
    """A kind of game that this subject doesn't have (D-30)."""


class NothingAskedError(Exception):
    """No goal, and nothing left of the prompt without the nicknames."""


class NoneLeftError(Exception):
    """The ten games are used, or the thirty tries."""

    def __init__(self, pause: timedelta, *, has_made_ten: bool) -> None:
        super().__init__()
        self.pause = pause
        self.has_made_ten = has_made_ten


async def offered_goals(
    db: AsyncSession, subject: Subject, year: int, picked: list[str]
) -> dict[str, Objective]:
    """The list a game can choose from. What the parent picked must be in it."""
    offered = await goals_for_games(db, subject, year)
    if not offered:
        raise NoListError
    if not offered.keys() >= set(picked):
        raise UnknownGoalsError
    return offered


async def check_can_change(db: AsyncSession, parent_id: UUID, game_id: UUID) -> None:
    """A changed question needs AI, and that's only for the subjects we offer."""
    game = await find_game(db, parent_id, game_id)
    if game.subject not in await offered_subjects(db):
        raise ClosedSubjectError


async def add_build(
    db: AsyncSession, parent_id: UUID, new: NewBuild
) -> tuple[BuildOut, Job | None]:
    """Write down a new build. Its job still has to be started. There's none if we have it already.

    A family's requests wait in line here. So ten at once can't become eleven, and the same one
    twice is one build.
    """
    await lock_family(db, parent_id)
    if await db.scalar(select(Build.id).where(Build.id == new.id)):
        return await find_build(db, parent_id, new.id), None
    offered = await offered_goals(db, new.subject, new.year, new.goals)
    if new.type and new.type not in KINDS[new.subject]:
        raise UnknownKindError
    later = [
        await learnt_a_year_later(db, new.subject, year)
        for year in range(new.year, new.year + YEARS_AHEAD)
    ]
    nicknames = [child.nickname for child in await list_children(db, parent_id)]
    prompt = without_names(new.prompt, nicknames)
    if not prompt and not new.goals:
        raise NothingAskedError
    now = clock.now()
    tries, made = await _tries_and_games(db, parent_id)
    counted = _left(tries, made)
    if not counted.left and counted.next_at:
        has_made_ten = len(made) >= limits.GAMES_AT_ONCE
        raise NoneLeftError(counted.next_at - now, has_made_ten=has_made_ten)
    facts = new.model_dump(exclude={"prompt"})
    added = await db.scalar(
        insert(Build)
        .values(**facts, parent_id=parent_id, prompt=prompt, created_at=now, moved_at=now)
        .on_conflict_do_nothing(index_elements=[Build.id])
        .returning(Build.id)
    )
    if added is None:  # Another family used this ID at the same moment.
        raise BuildNotFoundError
    await db.commit()
    goals = as_goals(offered.values())
    wish = Wish(
        year=new.year,
        subject=new.subject,
        level=new.level,
        type=new.type,
        goals=tuple(goal for goal in goals if goal.code in new.goals),
        prompt=prompt,
    )
    job = Job(new.id, parent_id, wish, offered=goals, later=tuple(map(as_goals, later)))
    return await find_build(db, parent_id, new.id), job


def as_goals(objectives: Iterable[Objective]) -> tuple[Goal, ...]:
    return tuple(Goal(code=it.code, words=it.words, topic=it.topic) for it in objectives)


async def find_build(db: AsyncSession, parent_id: UUID, build_id: UUID) -> BuildOut:
    theirs = select(Build).where(Build.id == build_id, Build.parent_id == parent_id)
    build = await db.scalar(theirs)
    if build is None:
        raise BuildNotFoundError
    if build.step in RUNNING and is_lost(build):
        await db.commit()  # Gives back its connection: the next line needs one of its own.
        await give_up(build_id, Failed())
        build = await db.scalar(theirs.execution_options(populate_existing=True))
    if build is None or (build.step == "ready" and build.game_id is None):
        raise BuildNotFoundError
    return BuildOut.model_validate(build)


async def games_left(db: AsyncSession, parent_id: UUID) -> Left:
    """Each game and each try comes back by itself, 24 hours after it was started."""
    return _left(*await _tries_and_games(db, parent_id))


async def _tries_and_games(
    db: AsyncSession, parent_id: UUID
) -> tuple[list[datetime], list[datetime]]:
    """When each was started, oldest first. Only a game that's there or on its way is one of the
    ten: failed and refused ones are only tries."""
    since = clock.now() - limits.A_GAME_COMES_BACK_AFTER
    rows = await db.execute(
        select(Build.created_at, or_(Build.step == "ready", is_running()))
        .where(Build.parent_id == parent_id, Build.created_at > since, ~is_idea())
        .order_by(Build.created_at)
    )
    started = rows.all()
    return [at for at, _ in started], [at for at, is_a_game in started if is_a_game]


def _left(tries: list[datetime], made: list[datetime]) -> Left:
    counted = ((tries, limits.TRIES_AT_ONCE), (made, limits.GAMES_AT_ONCE))
    left = max(0, min(most - len(used) for used, most in counted))
    # If both are used up, one that comes back is no use without the other.
    oldest = [used[0] for used, most in counted if len(used) >= most] or made[:1]
    next_at = max(oldest) + limits.A_GAME_COMES_BACK_AFTER if oldest else None
    return Left(left=left, next_at=next_at)
