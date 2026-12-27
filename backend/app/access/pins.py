"""PINs: entering the children's area with one, and changing one."""

import asyncio
from datetime import timedelta
from uuid import UUID

from fastapi import Response
from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

from app import clock
from app.access import limits
from app.access.models import Session
from app.access.service import Actor, hold_device, start_session
from app.accounts.passwords import hash_secret, verify_secret
from app.children.service import lock_child


class PinError(Exception):
    """The PIN didn't open the child's area. After too many tries, there's a pause."""

    def __init__(self, pause: timedelta | None = None) -> None:
        super().__init__()
        self.pause = pause


class WrongPinError(PinError):
    """That isn't this child's PIN."""


class PinPausedError(PinError):
    """Wrong too often. Wait before trying again."""


async def enter_as_child(
    db: AsyncSession, response: Response, actor: Actor, child_id: UUID, pin: str
) -> None:
    """Hand the device to a child. Whoever was using it, such as the parent, is signed out."""
    await hold_device(db, actor.device_id)
    # This also locks the child, so many guesses sent at once can't slip past the limit.
    child = await lock_child(db, actor.parent_id, child_id)
    now = clock.now()
    if child.pin_paused_until and child.pin_paused_until > now:
        raise PinPausedError(child.pin_paused_until - now)
    if not await asyncio.to_thread(verify_secret, pin, child.pin_hash):
        child.wrong_pins += 1
        pause = limits.PIN_PAUSE_LASTS if child.wrong_pins >= limits.WRONG_PINS_ALLOWED else None
        if pause:
            child.wrong_pins = 0
            child.pin_paused_until = now + pause
        await db.commit()
        raise WrongPinError(pause)
    child.wrong_pins = 0
    child.pin_paused_until = None
    await start_session(db, response, actor.device_id, "child", limits.CHILD_STAYS_IN, child.id)
    await db.commit()


async def set_pin(db: AsyncSession, parent_id: UUID, child_id: UUID, pin: str) -> None:
    """Whoever is inside with the old PIN is sent out: someone else may have learned it."""
    pin_hash = await asyncio.to_thread(hash_secret, pin)
    # Lock the child first. Anyone entering at this moment either finishes, and is then sent out,
    # or waits and needs the new PIN.
    child = await lock_child(db, parent_id, child_id)
    child.pin_hash = pin_hash
    child.wrong_pins = 0
    child.pin_paused_until = None
    await db.execute(delete(Session).where(Session.child_id == child_id))
    await db.commit()
