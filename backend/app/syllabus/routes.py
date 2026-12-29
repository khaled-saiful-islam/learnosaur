"""The syllabus, in words for a parent."""

from typing import Annotated

from fastapi import APIRouter, Query

from app.access.deps import SignedInParent
from app.db import Database
from app.syllabus import service
from app.syllabus.schemas import SubjectsOut, SyllabusOut
from app.values import Subject

router = APIRouter(prefix="/api/syllabus", tags=["syllabus"])


@router.get("")
async def list_subjects(parent: SignedInParent, db: Database) -> SubjectsOut:
    return SubjectsOut(subjects=await service.offered_subjects(db))


@router.get("/{subject}")
async def read_syllabus(
    subject: Subject,
    year: Annotated[int, Query(ge=1, le=6)],
    parent: SignedInParent,
    db: Database,
) -> SyllabusOut:
    return await service.read_syllabus(db, subject, year)
