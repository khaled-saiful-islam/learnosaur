import asyncio
from collections.abc import Sequence
from uuid import UUID, uuid4

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.accounts.models import Parent
from app.accounts.passwords import hash_secret
from app.children.models import Child
from app.children.schemas import ChildChanges, NewChild

MAX_CHILDREN = 2


class TooManyChildrenError(Exception):
    """The family already has as many children as allowed."""


class AlreadyAddedError(Exception):
    """This family already has a child with that ID, so the reply to an earlier save was lost."""

    def __init__(self, child_id: UUID) -> None:
        super().__init__()
        self.child_id = child_id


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


async def lock_family(db: AsyncSession, parent_id: UUID) -> None:
    """Requests for one family that must not mix wait in line here, until a commit.

    Lock the family before its children.
    """
    family = await db.scalar(select(Parent.id).where(Parent.id == parent_id).with_for_update())
    if family is None:
        raise FamilyGoneError


async def add_child(db: AsyncSession, parent_id: UUID, details: NewChild) -> Child:
    pin_hash = await asyncio.to_thread(hash_secret, details.pin)
    # Two requests can't both take the last place.
    await lock_family(db, parent_id)
    known = await db.get(Child, details.id) if details.id else None
    if known and known.parent_id == parent_id:
        raise AlreadyAddedError(known.id)
    taken = await db.scalar(
        select(func.count()).select_from(Child).where(Child.parent_id == parent_id)
    )
    if (taken or 0) >= MAX_CHILDREN:
        raise TooManyChildrenError
    # An ID that another family already has says nothing about them. This child gets a new one.
    child_id = details.id if details.id and not known else uuid4()
    facts = details.model_dump(exclude={"id", "pin"})
    child = Child(id=child_id, parent_id=parent_id, pin_hash=pin_hash, **facts)
    db.add(child)
    await db.commit()
    return child


async def lock_child(db: AsyncSession, parent_id: UUID, child_id: UUID) -> Child:
    """Find a child, and make anyone else who wants to change or delete them wait for a commit.

    Another family's child looks exactly like one that doesn't exist.
    """
    child = await db.scalar(
        select(Child).where(Child.id == child_id, Child.parent_id == parent_id).with_for_update()
    )
    if child is None:
        raise ChildNotFoundError
    return child


async def lock_children(db: AsyncSession, parent_id: UUID) -> Sequence[Child]:
    """All of a family's children, always locked in the same order, until a commit."""
    family = select(Child).where(Child.parent_id == parent_id).order_by(Child.created_at, Child.id)
    return (await db.scalars(family.with_for_update())).all()


async def change_child(
    db: AsyncSession, parent_id: UUID, child_id: UUID, changes: ChildChanges
) -> Child:
    child = await lock_child(db, parent_id, child_id)
    for name, value in changes.model_dump(exclude_unset=True).items():
        setattr(child, name, value)
    await db.commit()
    return child


async def delete_child(db: AsyncSession, parent_id: UUID, child_id: UUID) -> None:
    await db.delete(await lock_child(db, parent_id, child_id))
    await db.commit()
