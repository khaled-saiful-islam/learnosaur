"""The syllabus, in words for a parent."""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status

from app.access.deps import SignedInParent
from app.db import Database
from app.syllabus import service
from app.syllabus.schemas import SyllabusOut
from app.values import Subject

router = APIRouter(prefix="/api/syllabus", tags=["syllabus"])


@router.get("/{subject}")
async def read_syllabus(
    subject: Subject,
    year: Annotated[int, Query(ge=1, le=6)],
    parent: SignedInParent,
    db: Database,
) -> SyllabusOut:
    syllabus = await service.read_syllabus(db, subject, year)
    if syllabus is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "The list for this subject isn't ready yet.")
    return syllabus
