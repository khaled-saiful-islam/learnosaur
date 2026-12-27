"""Who is using this device, and what they had to prove."""

import asyncio
from dataclasses import dataclass
from datetime import timedelta
from typing import Literal
from uuid import UUID

from fastapi import Response
from sqlalchemy import and_, delete, select, text, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app import clock
from app.access import cookies, limits
from app.access.models import Device, Session, SessionRole, SignInFailure
from app.access.tokens import hash_token, new_token
from app.accounts.models import Parent
from app.accounts.passwords import hash_secret, verify_secret

# Checked when an email is unknown, so the reply takes as long as for a real account.
_NOBODYS_HASH = hash_secret(new_token())


class WrongPasswordError(Exception):
    """The email and password don't match."""


class TooManyTriesError(Exception):
    """Wrong too often. Wait before trying again."""


@dataclass(frozen=True)
class Actor:
    """Who is asking. 'device' means the family is known, but nobody has said who they are."""

    role: Literal["device", "parent", "child"]
    parent_id: UUID
    device_id: UUID


async def find_actor(
    db: AsyncSession, device_token: str | None, session_token: str | None
) -> Actor | None:
    """None means a guest: no parent has signed in on this device."""
    now = clock.now()
    is_current = and_(
        Session.device_id == Device.id,
        Session.token_hash == hash_token(session_token or ""),
        Session.expires_at > now,
    )
    found = await db.execute(
        select(Device, Session)
        .outerjoin(Session, is_current)
        .where(Device.token_hash == hash_token(device_token or ""), Device.expires_at > now)
    )
    device, session = found.one_or_none() or (None, None)
    if device is None:
        return None
    if session is None:
        return Actor(role="device", parent_id=device.parent_id, device_id=device.id)
    if session.role == "parent" and not await keep_parent_area_open(db, session):
        # Another tab signed out or handed over the device just now, so look again.
        return await find_actor(db, device_token, session_token)
    return Actor(role=session.role, parent_id=device.parent_id, device_id=device.id)


async def keep_parent_area_open(db: AsyncSession, session: Session) -> bool:
    """Each use starts the 30 minutes again. False means this session has just ended.

    It matches the token too, so it can never extend the session of whoever uses the device next.
    """
    still_open = await db.scalar(
        update(Session)
        .where(Session.device_id == session.device_id, Session.token_hash == session.token_hash)
        .values(expires_at=clock.now() + limits.PARENT_LOCKS_AFTER)
        .returning(Session.device_id)
        .execution_options(synchronize_session=False)
    )
    await db.commit()
    return still_open is not None


async def one_at_a_time(db: AsyncSession, email: str) -> None:
    """Wait for anyone else signing in with this email or deleting its account.

    Without this, many guesses sent at once could slip past the limit. It lasts until a commit.
    """
    await db.execute(text("select pg_advisory_xact_lock(hashtext(:email))"), {"email": email})


async def check_password(db: AsyncSession, email: str, password: str) -> Parent:
    """Return the parent if the password is right. A wrong try is counted straight away.

    Commit when you've done what the password was for. Until then, no one else can sign in with
    this email or delete the account.
    """
    await one_at_a_time(db, email)
    wrong_tries = await db.scalars(
        select(SignInFailure.happened_at)
        .where(SignInFailure.email == email)
        .order_by(SignInFailure.happened_at.desc())
        .limit(limits.WRONG_PASSWORDS_ALLOWED)
    )
    if limits.is_paused(wrong_tries.all(), clock.now()):
        raise TooManyTriesError
    parent = await db.scalar(select(Parent).where(Parent.email == email))
    hashed = parent.password_hash if parent else _NOBODYS_HASH
    right = await asyncio.to_thread(verify_secret, password, hashed)
    too_old = clock.now() - limits.KEEP_WRONG_PASSWORDS
    await db.execute(delete(SignInFailure).where(SignInFailure.happened_at <= too_old))
    if parent is None or not right:
        db.add(SignInFailure(email=email, happened_at=clock.now()))
        await db.commit()
        raise WrongPasswordError
    await db.execute(delete(SignInFailure).where(SignInFailure.email == email))
    return parent


async def link_device(
    db: AsyncSession, response: Response, parent: Parent, old_token: str | None
) -> None:
    """Remember this browser as the family's, with the parent using it."""
    await db.execute(delete(Device).where(Device.token_hash == hash_token(old_token or "")))
    token = new_token()
    device = Device(
        parent_id=parent.id,
        token_hash=hash_token(token),
        expires_at=clock.now() + limits.DEVICE_LASTS,
    )
    db.add(device)
    await db.flush()
    await start_session(db, response, device.id, "parent", limits.PARENT_LOCKS_AFTER)
    max_age = int(limits.DEVICE_LASTS.total_seconds())
    cookies.set_cookie(response, cookies.DEVICE, token, max_age)


async def start_session(
    db: AsyncSession, response: Response, device_id: UUID, role: SessionRole, lasts: timedelta
) -> None:
    token = new_token()
    values = {
        "role": role,
        "token_hash": hash_token(token),
        "expires_at": clock.now() + lasts,
    }
    await db.execute(
        insert(Session)
        .values(device_id=device_id, **values)
        .on_conflict_do_update(index_elements=[Session.device_id], set_=values)
    )
    # The server decides when a session ends, so the cookie only has to last long enough.
    cookies.set_cookie(response, cookies.SESSION, token, int(limits.DEVICE_LASTS.total_seconds()))


async def unlink_device(db: AsyncSession, response: Response, device_token: str | None) -> None:
    await db.execute(delete(Device).where(Device.token_hash == hash_token(device_token or "")))
    await db.commit()
    cookies.clear_cookies(response)
