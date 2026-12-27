import asyncio
from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.accounts.models import Parent
from app.accounts.passwords import hash_secret
from app.children.models import Child
from app.children.schemas import ChildChanges, NewChild

MAX_CHILDREN = 2


class TooManyChildrenError(Exception):
    """The family already has as many children as allowed."""


class ChildNotFoundError(Exception):
    """No such child in this family."""


class FamilyGoneError(Exception):
    """The account was deleted a moment ago, for example in another tab."""


async def list_children(db: AsyncSession, parent_id: UUID) -> Sequence[Child]:
    return (
        await db.scalars(
            select(Child).where(Child.parent_id == parent_id).order_by(Child.created_at, Child.id)
        )
    ).all()


async def add_child(db: AsyncSession, parent_id: UUID, details: NewChild) -> Child:
    pin_hash = await asyncio.to_thread(hash_secret, details.pin)
    # Requests for one family wait in line here, so two can't both take the last place.
    family = await db.scalar(select(Parent.id).where(Parent.id == parent_id).with_for_update())
    if family is None:
        raise FamilyGoneError
    taken = await db.scalar(
        select(func.count()).select_from(Child).where(Child.parent_id == parent_id)
    )
    if (taken or 0) >= MAX_CHILDREN:
        raise TooManyChildrenError
    child = Child(parent_id=parent_id, pin_hash=pin_hash, **details.model_dump(exclude={"pin"}))
    db.add(child)
    await db.commit()
    return child


async def find_child(db: AsyncSession, parent_id: UUID, child_id: UUID) -> Child:
    """Another family's child looks exactly like one that doesn't exist."""
    child = await db.scalar(
        select(Child).where(Child.id == child_id, Child.parent_id == parent_id).with_for_update()
    )
    if child is None:
        raise ChildNotFoundError
    return child


async def change_child(
    db: AsyncSession, parent_id: UUID, child_id: UUID, changes: ChildChanges
) -> Child:
    child = await find_child(db, parent_id, child_id)
    for name, value in changes.model_dump(exclude_unset=True).items():
        setattr(child, name, value)
    await db.commit()
    return child


async def set_pin(db: AsyncSession, parent_id: UUID, child_id: UUID, pin: str) -> None:
    pin_hash = await asyncio.to_thread(hash_secret, pin)
    child = await find_child(db, parent_id, child_id)
    child.pin_hash = pin_hash
    child.wrong_pins = 0
    child.pin_paused_until = None
    await db.commit()


async def delete_child(db: AsyncSession, parent_id: UUID, child_id: UUID) -> None:
    await db.delete(await find_child(db, parent_id, child_id))
    await db.commit()
