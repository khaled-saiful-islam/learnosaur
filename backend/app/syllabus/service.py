"""What a child learns in a year, for their parent."""

from itertools import groupby
from operator import attrgetter

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.syllabus.models import Objective, SyllabusEdition
from app.syllabus.schemas import AreaOut, ObjectiveOut, SyllabusOut, TopicOut
from app.values import Subject


async def read_syllabus(db: AsyncSession, subject: Subject, year: int) -> SyllabusOut | None:
    """The offered list for one year, in the order of its file. None if there isn't one yet."""
    offered = select(SyllabusEdition).where(
        SyllabusEdition.subject == subject, SyllabusEdition.offered
    )
    edition = await db.scalar(offered)
    if edition is None:
        return None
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
