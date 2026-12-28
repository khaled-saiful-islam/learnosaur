"""Reads how it's going with each goal. `games/rounds.py` writes it when a round is finished."""

from collections.abc import Sequence
from datetime import datetime
from itertools import groupby
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.children.models import Child
from app.children.service import ChildNotFoundError
from app.progress.models import GoalPlay
from app.progress.schemas import GoalProgress
from app.progress.states import MOST_PLAYS, Play, state_of, that_count
from app.syllabus.models import Objective, SyllabusEdition
from app.values import Subject


async def read_progress(
    db: AsyncSession, parent_id: UUID, child_id: UUID, subject: Subject
) -> list[GoalProgress]:
    """Every goal this child has practised, of any year, in the order of the list."""
    theirs = select(Child.id).where(Child.id == child_id, Child.parent_id == parent_id)
    if await db.scalar(theirs) is None:
        raise ChildNotFoundError
    newest_first = (GoalPlay.played_at.desc(), GoalPlay.round_id)
    place = func.row_number().over(partition_by=GoalPlay.objective_id, order_by=newest_first)
    played = select(GoalPlay, place.label("place")).where(GoalPlay.child_id == child_id).subquery()
    found = await db.execute(
        select(Objective.code, played.c.got_right, played.c.asked, played.c.played_at)
        .join(played, played.c.objective_id == Objective.id)
        .join(SyllabusEdition, SyllabusEdition.id == Objective.edition_id)
        .where(
            played.c.place <= MOST_PLAYS,
            SyllabusEdition.subject == subject,
            SyllabusEdition.offered,
            # A "do together" is never shown as covered (CURR-8).
            Objective.practice == "game",
        )
        .order_by(Objective.position, played.c.place)
    )
    return [
        _one_goal(code, [(Play(it.got_right, it.asked), it.played_at) for it in its])
        for code, its in groupby(found, lambda it: it.code)
    ]


def _one_goal(code: str, newest_first: Sequence[tuple[Play, datetime]]) -> GoalProgress:
    plays = [play for play, _ in newest_first]
    counting = that_count(plays)
    return GoalProgress(
        code=code,
        state=state_of(plays),
        right=sum(it.right for it in counting),
        asked=sum(it.asked for it in counting),
        plays=len(counting),
        last_played=newest_first[0][1],
    )
