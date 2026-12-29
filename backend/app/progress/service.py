"""Reads how it's going with each goal. `games/rounds.py` writes it when a round is finished."""

from collections.abc import Sequence
from datetime import datetime
from itertools import groupby
from typing import Any
from uuid import UUID

from sqlalchemy import Select, and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.children.models import Child
from app.children.service import ChildNotFoundError
from app.progress.models import GoalPlay
from app.progress.schemas import GoalProgress
from app.progress.states import MOST_PLAYS, Play, state_of, that_count
from app.syllabus.models import Objective, SyllabusEdition
from app.syllabus.service import NoListError, offered_subjects
from app.values import Subject


async def read_progress(
    db: AsyncSession, parent_id: UUID, child_id: UUID, subject: Subject
) -> list[GoalProgress]:
    """Every goal of the offered list this child has practised, of any year, in the list's order."""
    theirs = select(Child.id).where(Child.id == child_id, Child.parent_id == parent_id)
    if await db.scalar(theirs) is None:
        raise ChildNotFoundError
    if subject not in await offered_subjects(db):
        raise NoListError
    played = _plays(child_id, subject).subquery()
    found = await db.execute(
        select(played)
        .where(played.c.place <= MOST_PLAYS)
        .order_by(played.c.position, played.c.place)
    )
    return [
        _one_goal(code, [(Play(it.got_right, it.asked), it.played_at) for it in its])
        for code, its in groupby(found, lambda it: it.code)
    ]


def _plays(child_id: UUID, subject: Subject) -> Select[*tuple[Any, ...]]:
    """This child's plays, each with its place among those of the same goal, the newest first.

    A play is linked to a goal of the edition its game was made from. In a newer edition of the
    same curriculum, the goal with the same code is the same goal, so the play counts for that.
    """
    listed = (
        select(Objective.code, Objective.position, SyllabusEdition.curriculum_id)
        .join(SyllabusEdition, SyllabusEdition.id == Objective.edition_id)
        .where(
            SyllabusEdition.subject == subject,
            SyllabusEdition.offered,
            # A "do together" is never shown as covered (CURR-8).
            Objective.practice == "game",
        )
        .subquery()
    )
    newest_first = (GoalPlay.played_at.desc(), GoalPlay.round_id)
    place = func.row_number().over(partition_by=listed.c.code, order_by=newest_first)
    facts = (GoalPlay.got_right, GoalPlay.asked, GoalPlay.played_at, place.label("place"))
    return (
        select(listed.c.code, listed.c.position, *facts)
        .select_from(GoalPlay)
        .join(Objective, Objective.id == GoalPlay.objective_id)
        .join(SyllabusEdition, SyllabusEdition.id == Objective.edition_id)
        .join(
            listed,
            and_(
                listed.c.code == Objective.code,
                listed.c.curriculum_id == SyllabusEdition.curriculum_id,
            ),
        )
        .where(GoalPlay.child_id == child_id, SyllabusEdition.subject == subject)
    )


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
