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


class DeviceGoneError(Exception):
    """This device was forgotten a moment ago, for example in another tab."""


@dataclass(frozen=True)
class Actor:
    """Who is asking. 'device' means the family is known, but nobody has said who they are."""

    role: Literal["device", "parent", "child"]
    parent_id: UUID
    device_id: UUID
    child_id: UUID | None = None


async def find_actor(
    db: AsyncSession,
    device_token: str | None,
    session_token: str | None,
    page_token: str | None,
) -> Actor | None:
    """None means a guest: no parent has signed in on this device."""
    now = clock.now()
    # The browser's half and the page's half. One alone opens nothing (start_session).
    key = (session_token or "") + (page_token or "")
    is_current = and_(
        Session.device_id == Device.id,
        Session.token_hash == hash_token(key),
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
        return await find_actor(db, device_token, session_token, page_token)
    return Actor(
        role=session.role,
        parent_id=device.parent_id,
        device_id=device.id,
        child_id=session.child_id,
    )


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


async def check_password(
    db: AsyncSession, email: str, password: str, device_token: str | None = None
) -> Parent:
    """Return the parent if the password is right. A wrong try is counted straight away.

    Commit when you've done what the password was for. Until then, no one else can sign in with
    this email or delete the account.
    """
    await one_at_a_time(db, email)
    return await _check(db, email, password, await _linked_device(db, email, device_token))


async def _linked_device(db: AsyncSession, email: str, token: str | None) -> UUID | None:
    """The device, if it's linked to the family with this email. It can't be forgotten meanwhile.

    A device of another family doesn't count: a stranger could link as many as they like.
    """
    device_id: UUID | None = await db.scalar(
        select(Device.id)
        .join(Parent, Parent.id == Device.parent_id)
        .where(
            Device.token_hash == hash_token(token or ""),
            Device.expires_at > clock.now(),
            Parent.email == email,
        )
        .with_for_update(read=True, key_share=True, of=Device)
    )
    return device_id


async def _is_paused(db: AsyncSession, email: str, device_id: UUID | None) -> bool:
    """Tries on a linked device pause only that device. All others pause the email everywhere.

    The owner decided that (D-28). The two never add up.
    """
    counts = [SignInFailure.email == email]
    if device_id:
        counts.append(SignInFailure.device_id == device_id)
    for whose in counts:
        wrong_tries = await db.scalars(
            select(SignInFailure.happened_at)
            .where(whose)
            .order_by(SignInFailure.happened_at.desc())
            .limit(limits.WRONG_PASSWORDS_ALLOWED)
        )
        if limits.is_paused(wrong_tries.all(), clock.now()):
            return True
    return False


async def _check(db: AsyncSession, email: str, password: str, device_id: UUID | None) -> Parent:
    """Call `one_at_a_time` first."""
    if await _is_paused(db, email, device_id):
        raise TooManyTriesError
    parent = await db.scalar(select(Parent).where(Parent.email == email))
    hashed = parent.password_hash if parent else _NOBODYS_HASH
    right = await asyncio.to_thread(verify_secret, password, hashed)
    too_old = clock.now() - limits.KEEP_WRONG_PASSWORDS
    await db.execute(delete(SignInFailure).where(SignInFailure.happened_at <= too_old))
    if parent is None or not right:
        whose = {"device_id": device_id} if device_id else {"email": email}
        db.add(SignInFailure(happened_at=clock.now(), **whose))
        await db.commit()
        raise WrongPasswordError
    # Only this count. Someone who's guessing elsewhere mustn't get ten more.
    mine = SignInFailure.device_id == device_id if device_id else SignInFailure.email == email
    await db.execute(delete(SignInFailure).where(mine))
    return parent


async def check_family_password(db: AsyncSession, actor: Actor, password: str) -> Parent | None:
    """The same check when we already know the family. None if it was deleted a moment ago.

    That mustn't count as a wrong password: it would keep the email we've just been asked to
    forget. Nor does it count on a device that was forgotten a moment ago.
    """
    email = await _email_of(db, actor.parent_id)
    if email is None:
        return None
    await one_at_a_time(db, email)
    if await _email_of(db, actor.parent_id) is None:
        return None
    await hold_device(db, actor.device_id)
    return await _check(db, email, password, actor.device_id)


async def _email_of(db: AsyncSession, parent_id: UUID) -> str | None:
    email: str | None = await db.scalar(select(Parent.email).where(Parent.id == parent_id))
    return email


@dataclass(frozen=True)
class Linked:
    key: str
    """The page's half of the parent's key"""
    is_new: bool
    """Until now the device was nobody's, or another family's."""


async def link_device(
    db: AsyncSession, response: Response, parent: Parent, old_token: str | None
) -> Linked:
    """Remember this browser as the family's, and let the parent in.

    A browser that's theirs already stays the same device. If the parent leaves before our reply
    comes, the browser keeps its old cookie, and the children can still enter with it.
    """
    expires_at = clock.now() + limits.DEVICE_LASTS
    token, device_id = old_token or "", None
    if old_token:
        device_id = await db.scalar(
            update(Device)
            .where(
                Device.token_hash == hash_token(old_token),
                Device.parent_id == parent.id,
                Device.expires_at > clock.now(),
            )
            .values(expires_at=expires_at)
            .returning(Device.id)
        )
    is_new = device_id is None
    if device_id is None:
        await db.execute(delete(Device).where(Device.token_hash == hash_token(token)))
        token = new_token()
        device = Device(parent_id=parent.id, token_hash=hash_token(token), expires_at=expires_at)
        db.add(device)
        await db.flush()
        device_id = device.id
    max_age = int(limits.DEVICE_LASTS.total_seconds())
    cookies.set_cookie(response, cookies.DEVICE, token, max_age)
    return Linked(key=await open_for_parent(db, response, device_id), is_new=is_new)


async def hold_device(db: AsyncSession, device_id: UUID) -> None:
    """Nobody can forget the device until we're done. Lock it before anything it leads to."""
    device = select(Device.id).where(Device.id == device_id)
    if await db.scalar(device.with_for_update(read=True, key_share=True)) is None:
        raise DeviceGoneError


async def open_for_parent(db: AsyncSession, response: Response, device_id: UUID) -> str:
    """Let the parent in. Returns the page's half of the key."""
    return await start_session(db, response, device_id, "parent", limits.PARENT_LOCKS_AFTER)


async def start_session(
    db: AsyncSession,
    response: Response,
    device_id: UUID,
    role: SessionRole,
    lasts: timedelta,
    child_id: UUID | None = None,
) -> str:
    """Let someone in, once the page that asked has stored the half of the key we return.

    On a slow line they may have left that page before the reply comes, and somebody else may be
    holding the device. The browser stores its half anyway, so that half alone opens nothing (D-21).
    Whoever used the device before is signed out: it has room for only one session.
    """
    browsers_half, pages_half = new_token(), new_token()
    values = {
        "role": role,
        "child_id": child_id,
        "token_hash": hash_token(browsers_half + pages_half),
        "expires_at": clock.now() + lasts,
    }
    await db.execute(
        insert(Session)
        .values(device_id=device_id, **values)
        .on_conflict_do_update(index_elements=[Session.device_id], set_=values)
    )
    # The server decides when a session ends, so the cookie only has to last long enough.
    max_age = int(limits.DEVICE_LASTS.total_seconds())
    cookies.set_cookie(response, cookies.SESSION, browsers_half, max_age)
    return pages_half


async def end_session(db: AsyncSession, device_id: UUID, role: SessionRole) -> None:
    """Back to "Who's playing?". Does nothing if someone in another role is using the device."""
    await db.execute(delete(Session).where(Session.device_id == device_id, Session.role == role))
    await db.commit()


async def open_parent_area(
    db: AsyncSession, response: Response, actor: Actor, password: str
) -> str:
    """The way from the children's area to the parent's. Returns the page's half of the key."""
    if await check_family_password(db, actor, password) is None:
        raise DeviceGoneError
    pages_half = await open_for_parent(db, response, actor.device_id)
    await db.commit()
    return pages_half


async def unlink_device(db: AsyncSession, response: Response, device_id: UUID) -> None:
    await db.execute(delete(Device).where(Device.id == device_id))
    await db.commit()
    cookies.clear_cookies(response)
