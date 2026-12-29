"""What a child learns in a year, for their parent and for making games."""

from itertools import groupby
from operator import attrgetter
from typing import get_args

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.syllabus.models import Objective, SyllabusEdition
from app.syllabus.schemas import AreaOut, ObjectiveOut, SyllabusOut, TopicOut
from app.values import Subject


class NoListError(HTTPException):
    """No parent is offered this subject: it has no list yet, or we're only trying one out."""

    def __init__(self) -> None:
        super().__init__(status.HTTP_404_NOT_FOUND, "The list for this subject isn't ready yet.")


async def offered_subjects(db: AsyncSession) -> list[Subject]:
    """What a parent can choose from, in the order of the app."""
    offered = select(SyllabusEdition.subject).where(SyllabusEdition.offered)
    found = set(await db.scalars(offered))
    return [subject for subject in get_args(Subject) if subject in found]


async def goals_for_games(db: AsyncSession, subject: Subject, year: int) -> dict[str, Objective]:
    """The objectives a new game may have, by code, in the order of the file. None is a "do
    together" (CURR-8). Empty when there's no list yet.
    """
    found = await db.scalars(
        select(Objective)
        .join(SyllabusEdition, SyllabusEdition.id == Objective.edition_id)
        .where(
            SyllabusEdition.subject == subject,
            SyllabusEdition.offered,
            Objective.years.contains([year]),
            Objective.practice == "game",
        )
        .order_by(Objective.position)
    )
    return {it.code: it for it in found}


async def read_syllabus(db: AsyncSession, subject: Subject, year: int) -> SyllabusOut:
    """The offered list for one year, in the order of its file."""
    offered = select(SyllabusEdition).where(
        SyllabusEdition.subject == subject, SyllabusEdition.offered
    )
    edition = await db.scalar(offered)
    if edition is None:
        raise NoListError
    of_the_year = (
        select(Objective)
        .where(Objective.edition_id == edition.id, Objective.years.contains([year]))
        .order_by(Objective.position)
    )
    objectives = await db.scalars(of_the_year)
    return SyllabusOut(
        curriculum=edition.curriculum,
        edition=edition.edition,
        notice=edition.notice,
        subject=subject,
        year=year,
        areas=[
            AreaOut(
                name=area,
                topics=[
                    TopicOut(name=topic, objectives=[ObjectiveOut.model_validate(it) for it in its])
                    for topic, its in groupby(in_area, attrgetter("topic"))
                ],
            )
            for area, in_area in groupby(objectives, attrgetter("area"))
        ],
    )


async def learnt_a_year_later(db: AsyncSession, subject: Subject, year: int) -> list[Objective]:
    """What's new in the next year, in the order of the file. Also what families do together, but
    nothing that's in this year's list or an earlier one. After Year 6 there's nothing.
    """
    found = await db.scalars(
        select(Objective)
        .join(SyllabusEdition, SyllabusEdition.id == Objective.edition_id)
        .where(
            SyllabusEdition.subject == subject,
            SyllabusEdition.offered,
            Objective.years.contains([year + 1]),
            ~Objective.years.overlap(list(range(1, year + 1))),
        )
        .order_by(Objective.position)
    )
    return list(found)
