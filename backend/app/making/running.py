"""One build, from the parent's wish to a game. It runs after the request has been answered."""

import asyncio
from dataclasses import dataclass, replace
from datetime import datetime
from typing import Literal
from uuid import UUID

from sqlalchemy import ColumnElement, and_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app import clock
from app.children.service import FamilyGoneError, lock_family
from app.db import SessionFactory
from app.errors import log_where
from app.games.samples import NewGame
from app.games.service import add_game
from app.making import limits
from app.making.checkers import is_about_facts
from app.making.kinds import KINDS
from app.making.models import Build
from app.making.not_yet import not_yet
from app.making.parts import Failed, Goal, Made, Refused, Understood, Used, Wish
from app.making.spending import paid_even_if_it_breaks
from app.making.wiring import Parts

RUNNING = ("reading", "writing", "checking")
FAILED = "We couldn't make this game just now. It doesn't count, so you can try again."


@dataclass(frozen=True)
class Job:
    build_id: UUID
    parent_id: UUID
    wish: Wish
    offered: tuple[Goal, ...]
    later: tuple[tuple[Goal, ...], ...]
    """What children learn one year later, and two"""


class BuildOverError(Exception):
    """The family has gone, or this build was given up. Nobody waits for it any more."""


class NotWhatWeAskedError(Exception):
    """The AI part gave something else than a parent asked for. It counts as no answer."""


def is_running() -> ColumnElement[bool]:
    """Still being made, and not lost."""
    return and_(Build.step.in_(RUNNING), Build.moved_at > _too_long_ago())


def is_lost(build: Build) -> bool:
    """It hasn't moved for longer than a build can take, so a server stopped half-way."""
    return build.moved_at <= _too_long_ago()


def _too_long_ago() -> datetime:
    return clock.now() - limits.A_BUILD_IS_LOST_AFTER


# Python only keeps a task that something points at.
_tasks: set[asyncio.Task[None]] = set()


def start(job: Job, parts: Parts) -> None:
    task = asyncio.create_task(_run(job, parts))
    _tasks.add(task)
    task.add_done_callback(_tasks.discard)


async def stop_all() -> None:
    """End every build now. Each one says so in the database first."""
    tasks = set(_tasks)
    for task in tasks:
        task.cancel()
    await asyncio.gather(*tasks, return_exceptions=True)


async def _run(job: Job, parts: Parts) -> None:
    """Whatever happens, the build ends, and an error never leaves here with a prompt in it."""
    used: list[Used] = []
    try:
        ending = await _ending(job, parts, used)
        if ending:
            await give_up(job.build_id, ending, used)
    except asyncio.CancelledError:
        # The server is stopping. Say so now: the parent would wait three minutes otherwise.
        await give_up(job.build_id, Failed(), used)
        raise
    except Exception as error:  # Not even the database answers. The build is lost, and shows it.
        log_where("Ending a build", error)


async def _ending(job: Job, parts: Parts, used: list[Used]) -> Refused | Failed | None:
    """None when there's a game."""
    try:
        async with asyncio.timeout(limits.A_BUILD_TAKES_AT_MOST.total_seconds()):
            result = await _make(job, parts, used)
        if not isinstance(result, Made):
            return result
        await _save(job, result, used)
    except (BuildOverError, FamilyGoneError):
        return Failed()
    except Exception as error:
        log_where("A build", error)
        return Failed()
    return None


async def _make(job: Job, parts: Parts, used: list[Used]) -> Made | Refused | Failed:
    with paid_even_if_it_breaks(used):
        understood = await parts.read(job.wish, job.offered)
    used.append(understood.used)
    if not isinstance(understood, Understood):
        return understood
    # What a parent picked, they get. The reader finds the goals only if they picked none.
    goals = job.wish.goals or _from_the_list(understood.goals, job.offered)
    facts = is_about_facts(job.wish.subject)
    wish = replace(
        job.wish,
        goals=goals,
        not_yet=not_yet(goals, job.offered, job.later, with_capitals=facts),
        found_by_us=not job.wish.goals,
    )
    await _move(job.build_id, "writing")

    async def now(step: Literal["writing", "checking"]) -> None:
        await _move(job.build_id, step)

    with paid_even_if_it_breaks(used):
        result = await parts.make(wish, now)
    used.append(result.used)
    return result


def _from_the_list(goals: tuple[Goal, ...], offered: tuple[Goal, ...]) -> tuple[Goal, ...]:
    codes = {goal.code for goal in goals}
    found = tuple(goal for goal in offered if goal.code in codes)
    if len(found) != len(codes) or not 1 <= len(found) <= 3:
        raise NotWhatWeAskedError
    return found


async def _move(build_id: UUID, step: str) -> None:
    async with SessionFactory() as db:
        moved = await db.scalar(
            update(Build)
            .where(Build.id == build_id, is_running())
            .values(step=step, moved_at=clock.now())
            .returning(Build.id)
        )
        await db.commit()
    if moved is None:
        raise BuildOverError


async def _save(job: Job, made: Made, used: list[Used]) -> None:
    """The game and the end of its build are stored together, or neither."""
    wish = job.wish
    if made.content.type not in ((wish.type,) if wish.type else KINDS[wish.subject]):
        raise NotWhatWeAskedError
    game = NewGame(
        title=made.title,
        subject=wish.subject,
        year=wish.year,
        level=wish.level,
        content=made.content,
    )
    async with SessionFactory() as db:
        # In the order that deleting a family uses, so the two can't wait for each other.
        await lock_family(db, job.parent_id)
        still_wanted = select(Build).where(Build.id == job.build_id, is_running())
        build = await db.scalar(still_wanted.with_for_update())
        if build is None:
            raise BuildOverError
        stored = await add_game(db, job.parent_id, game)
        await _end(db, job.build_id, used, step="ready", game_id=stored.id)
        await db.commit()


async def give_up(build_id: UUID, ending: Refused | Failed, used: list[Used] | None = None) -> None:
    """End a build without a game. The prompt was only kept for the game."""
    refused = isinstance(ending, Refused)
    async with SessionFactory() as db:
        await _end(
            db,
            build_id,
            used or [],
            step="refused" if refused else "failed",
            problem=ending.problem if isinstance(ending, Refused) else FAILED,
            instead=ending.instead if isinstance(ending, Refused) else None,
            prompt="",
        )
        await db.commit()


async def _end(db: AsyncSession, build_id: UUID, used: list[Used], **ending: object) -> None:
    """A build ends once. After that, nothing changes it."""
    models = dict.fromkeys(model for it in used for model in it.models)
    versions = dict.fromkeys(it.prompt_version for it in used if it.prompt_version)
    await db.execute(
        update(Build)
        .where(Build.id == build_id, Build.step.in_(RUNNING))
        .values(
            models=list(models),
            prompt_version=", ".join(versions),
            tokens=sum(it.tokens for it in used),
            moved_at=clock.now(),
            **ending,
        )
        .execution_options(synchronize_session=False)
    )
