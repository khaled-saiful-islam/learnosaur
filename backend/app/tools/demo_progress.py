"""What the demo children have practised so far, so a parent's page about it isn't empty.

Aina has goals in every state, all of her own year. Times tables (3Ni.07) went well until she
slipped three days ago. Danish has only started.
"""

from collections.abc import Mapping
from datetime import timedelta
from typing import NamedTuple
from uuid import UUID, uuid4

from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from app import clock
from app.games.content import questions
from app.games.models import Round
from app.games.rounds import finish_round, start_round
from app.games.samples import SAMPLES
from app.games.service import share_game
from app.progress.models import GoalPlay
from app.progress.states import Play
from app.syllabus.service import goals_for_games


class Played(NamedTuple):
    """A round of a sample with all its questions, as every round was before D-32.

    `wrong` is how many questions of a goal took a second try.
    """

    days_ago: int
    title: str
    wrong: Mapping[str, int]


class PlayedAndDeleted(NamedTuple):
    """A round of a game that's gone. Only this is left of it (D-28)."""

    days_ago: int
    goals: Mapping[str, Play]


AINA_PLAYED = (
    Played(21, "Meadow sprint", {"3Ni.07": 1}),
    Played(17, "Meadow sprint", {}),
    Played(13, "Number line-up", {"3Np.04": 2}),
    Played(11, "Find the slip", {"3Ni.04": 1, "3Ni.06": 1, "3Ni.08": 2}),
    Played(9, "Number line-up", {}),
    Played(6, "Find the slip", {"3Ni.08": 1}),
    Played(3, "Meadow sprint", {"3Ni.07": 5, "3Nc.02": 1}),
)
AINA_DELETED = (
    PlayedAndDeleted(16, {"3Nf.01": Play(6, 8), "3Nf.05": Play(3, 6)}),
    PlayedAndDeleted(12, {"3Nf.01": Play(8, 8)}),
    PlayedAndDeleted(8, {"3Gt.02": Play(4, 10)}),
    PlayedAndDeleted(5, {"3Nm.01": Play(9, 10), "3Nm.02": Play(5, 8)}),
    PlayedAndDeleted(2, {"3Nm.01": Play(8, 10)}),
    PlayedAndDeleted(1, {"3Gt.02": Play(7, 10)}),
)
# None of the samples is for Year 5.
DANISH_DELETED = (
    PlayedAndDeleted(18, {"5Nf.04": Play(4, 8), "5Nf.07": Play(5, 8)}),
    PlayedAndDeleted(7, {"5Ni.06": Play(6, 10)}),
    PlayedAndDeleted(4, {"5Nf.04": Play(6, 8)}),
    PlayedAndDeleted(2, {"5Gg.07": Play(7, 10)}),
)


async def add_progress(
    db: AsyncSession, parent_id: UUID, games: Mapping[str, UUID], children: Mapping[str, UUID]
) -> None:
    aina, danish = children["Aina"], children["Danish"]
    # These were shared only while she played them, so the games she has now are all new.
    titles = {it.title for it in AINA_PLAYED}
    for title in titles:
        await share_game(db, parent_id, games[title], {aina}, instead_of=set())
    for played in AINA_PLAYED:
        await _play(db, aina, games[played.title], played)
    for title in titles:
        await share_game(db, parent_id, games[title], set(), instead_of={aina})
    await _add_deleted(db, aina, 3, AINA_DELETED)
    await _add_deleted(db, danish, 5, DANISH_DELETED)
    await db.commit()


async def _play(db: AsyncSession, child_id: UUID, game_id: UUID, played: Played) -> None:
    """The same as when a child plays, and then it's moved to when it happened."""
    round_id = uuid4()
    await start_round(db, child_id, game_id, round_id)
    await finish_round(db, child_id, round_id, _tries(played))
    ago = timedelta(days=played.days_ago)
    await db.execute(
        update(Round)
        .where(Round.id == round_id)
        .values(started_at=Round.started_at - ago, finished_at=Round.finished_at - ago)
    )
    await db.execute(
        update(GoalPlay)
        .where(GoalPlay.round_id == round_id)
        .values(played_at=GoalPlay.played_at - ago)
    )
    await db.commit()


def _tries(played: Played) -> dict[str, int]:
    """The first questions of a goal are the ones that took a second try."""
    [content] = [it.content for it in SAMPLES if it.title == played.title]
    items = questions(content)
    slow = {
        it_id
        for code, wrong in played.wrong.items()
        for it_id in [it.id for it in items if it.goal == code][:wrong]
    }
    return {it.id: 2 if it.id in slow else 1 for it in items}


async def _add_deleted(
    db: AsyncSession, child_id: UUID, year: int, rounds: tuple[PlayedAndDeleted, ...]
) -> None:
    offered = await goals_for_games(db, "maths", year)
    now = clock.now()
    for it in rounds:
        round_id = uuid4()
        db.add_all(
            GoalPlay(
                round_id=round_id,
                objective_id=offered[code].id,
                child_id=child_id,
                played_at=now - timedelta(days=it.days_ago),
                asked=play.asked,
                got_right=play.right,
            )
            for code, play in it.goals.items()
        )
