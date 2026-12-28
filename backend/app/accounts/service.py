import asyncio

from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app import clock
from app.access.models import SignInFailure
from app.access.service import Actor, check_family_password
from app.accounts.models import Parent
from app.accounts.passwords import hash_secret
from app.children.service import lock_family
from app.games.content import read_content
from app.games.models import Game
from app.voice.words import words_in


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


async def delete_account(db: AsyncSession, actor: Actor, password: str) -> frozenset[str]:
    """Delete a family and everything about it. After a double tap there's nothing left to do.

    Returns the words of their games, because their sounds can go too.
    """
    parent = await check_family_password(db, actor, password)
    if parent is None:
        return frozenset()
    await lock_family(db, parent.id)
    # A question that's being changed right now waits, so we get its last words.
    theirs = select(Game.content).where(Game.parent_id == parent.id)
    games = await db.scalars(theirs.with_for_update(key_share=True))
    words = frozenset(word for content in games for word in words_in(read_content(content)))
    # Wrong tries on their devices go with the devices. The others have only the email.
    await db.execute(delete(SignInFailure).where(SignInFailure.email == parent.email))
    await db.delete(parent)
    await db.commit()
    return words
