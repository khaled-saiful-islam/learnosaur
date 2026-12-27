import asyncio
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app import clock
from app.access.service import check_password, one_at_a_time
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
    """Delete a family and everything about it.

    After a double tap, the second request finds nothing left to delete. That's fine, and it
    mustn't count as a wrong password: that would keep the email we've just been asked to forget.
    """
    email = await _email_of(db, parent_id)
    if email is None:
        return
    await one_at_a_time(db, email)
    if await _email_of(db, parent_id) is None:
        return
    await db.delete(await check_password(db, email, password))
    await db.commit()


async def _email_of(db: AsyncSession, parent_id: UUID) -> str | None:
    email: str | None = await db.scalar(select(Parent.email).where(Parent.id == parent_id))
    return email
