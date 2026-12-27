import asyncio
from uuid import UUID

from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app import clock
from app.access.service import check_family_password
from app.accounts.models import Parent
from app.accounts.passwords import hash_secret


class EmailTakenError(Exception):
    """This email already has an account."""


async def create_parent(db: AsyncSession, email: str, password: str) -> Parent:
    """Add a parent without committing.

    The database decides who was first. It's asked to skip a taken email instead of failing,
    because Postgres writes failed queries to its log, with the email in them.
    """
    password_hash = await asyncio.to_thread(hash_secret, password)
    parent: Parent | None = await db.scalar(
        insert(Parent)
        .values(email=email, password_hash=password_hash, consent_at=clock.now())
        .on_conflict_do_nothing(index_elements=[Parent.email])
        .returning(Parent)
    )
    if parent is None:
        raise EmailTakenError
    return parent


async def delete_account(db: AsyncSession, parent_id: UUID, password: str) -> None:
    """Delete a family and everything about it. After a double tap there's nothing left to do."""
    parent = await check_family_password(db, parent_id, password)
    if parent:
        await db.delete(parent)
        await db.commit()
