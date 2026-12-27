from collections.abc import Sequence
from uuid import UUID

from fastapi import APIRouter, HTTPException, status

from app.access.deps import SignedInParent
from app.children import service
from app.children.models import Child
from app.children.schemas import ChildChanges, ChildOut, NewChild, NewPin
from app.db import Database

router = APIRouter(prefix="/api/children", tags=["children"])


def not_found() -> HTTPException:
    return HTTPException(status.HTTP_404_NOT_FOUND, "We can't find that child.")


@router.get("", response_model=list[ChildOut])
async def list_children(parent: SignedInParent, db: Database) -> Sequence[Child]:
    return await service.list_children(db, parent.parent_id)


@router.post("", response_model=ChildOut, status_code=status.HTTP_201_CREATED)
async def add_child(details: NewChild, parent: SignedInParent, db: Database) -> Child:
    try:
        return await service.add_child(db, parent.parent_id, details)
    except service.TooManyChildrenError as error:
        limit = f"You can add up to {service.MAX_CHILDREN} children."
        raise HTTPException(status.HTTP_409_CONFLICT, limit) from error
    except service.FamilyGoneError as error:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sign in first.") from error


@router.patch("/{child_id}", response_model=ChildOut)
async def change_child(
    child_id: UUID, changes: ChildChanges, parent: SignedInParent, db: Database
) -> Child:
    try:
        return await service.change_child(db, parent.parent_id, child_id, changes)
    except service.ChildNotFoundError as error:
        raise not_found() from error


@router.put("/{child_id}/pin", status_code=status.HTTP_204_NO_CONTENT)
async def set_pin(child_id: UUID, new: NewPin, parent: SignedInParent, db: Database) -> None:
    try:
        await service.set_pin(db, parent.parent_id, child_id, new.pin)
    except service.ChildNotFoundError as error:
        raise not_found() from error


@router.delete("/{child_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_child(child_id: UUID, parent: SignedInParent, db: Database) -> None:
    try:
        await service.delete_child(db, parent.parent_id, child_id)
    except service.ChildNotFoundError as error:
        raise not_found() from error
