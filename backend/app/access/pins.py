"""Entering the children's area with a PIN."""

import asyncio
from uuid import UUID

from fastapi import Response
from sqlalchemy.ext.asyncio import AsyncSession

from app import clock
from app.access import limits
from app.access.service import Actor, hold_device, start_session
from app.accounts.passwords import verify_secret
from app.children.service import find_child


class WrongPinError(Exception):
    """That isn't this child's PIN."""


class PinPausedError(Exception):
    """Wrong too often. Wait before trying again."""


async def enter_as_child(
    db: AsyncSession, response: Response, actor: Actor, child_id: UUID, pin: str
) -> None:
    """Hand the device to a child. Whoever was using it, such as the parent, is signed out."""
    await hold_device(db, actor.device_id)
    # This also locks the child, so many guesses sent at once can't slip past the limit.
    child = await find_child(db, actor.parent_id, child_id)
    now = clock.now()
    if child.pin_paused_until and child.pin_paused_until > now:
        raise PinPausedError
    if not await asyncio.to_thread(verify_secret, pin, child.pin_hash):
        child.wrong_pins += 1
        if child.wrong_pins >= limits.WRONG_PINS_ALLOWED:
            child.wrong_pins = 0
            child.pin_paused_until = now + limits.PIN_PAUSE_LASTS
        await db.commit()
        raise WrongPinError
    child.wrong_pins = 0
    child.pin_paused_until = None
    await start_session(db, response, actor.device_id, "child", limits.CHILD_STAYS_IN, child.id)
    await db.commit()
