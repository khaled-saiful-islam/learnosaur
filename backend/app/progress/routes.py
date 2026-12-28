"""How it's going, for a child's own parent. A child never sees it."""

from uuid import UUID

from fastapi import APIRouter

from app.access.deps import SignedInParent
from app.children.routes import not_found
from app.children.service import ChildNotFoundError
from app.db import Database
from app.progress import service
from app.progress.schemas import ProgressOut
from app.values import Subject

router = APIRouter(prefix="/api/children", tags=["progress"])


@router.get("/{child_id}/progress")
async def read_progress(
    child_id: UUID, subject: Subject, parent: SignedInParent, db: Database
) -> ProgressOut:
    try:
        goals = await service.read_progress(db, parent.parent_id, child_id, subject)
    except ChildNotFoundError as error:
        raise not_found() from error
    return ProgressOut(goals=goals)
