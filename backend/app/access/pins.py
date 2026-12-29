"""PINs: entering the children's area with one, and changing one."""

import asyncio
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta
from itertools import compress
from uuid import UUID

from fastapi import Response
from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

from app import clock
from app.access import limits
from app.access.models import Session
from app.access.service import Actor, hold_device, start_session
from app.access.tokens import new_token
from app.accounts.passwords import hash_secret, verify_secret
from app.children.models import Child
from app.children.service import MAX_CHILDREN, ChildNotFoundError, lock_children

# Checked in the place of a child who isn't there, so the reply always takes as long (D-31).
_NOBODYS_HASH = hash_secret(new_token())


class PinError(Exception):
    """The PIN didn't open the child's area. After too many tries, there's a pause."""

    def __init__(self, pause: timedelta | None = None) -> None:
        super().__init__()
        self.pause = pause


class WrongPinError(PinError):
    """No child of this family has that PIN."""


class PinPausedError(PinError):
    """Wrong too often. Wait before trying again."""


class NoChildrenError(Exception):
    """The family has no children yet, so no PIN can be right."""


@dataclass(frozen=True)
class Entered:
    """A child is in, once the page has stored its half of the key."""

    child: Child
    key: str


async def enter_as_child(
    db: AsyncSession, response: Response, actor: Actor, pin: str, child_id: UUID | None = None
) -> Entered | Sequence[Child]:
    """Hand the device to the child with this PIN. Whoever was using it is signed out.

    If two have the same PIN, nobody is in yet: it returns both, and they say who they are.
    """
    await hold_device(db, actor.device_id)
    # This also locks the children, so many guesses sent at once can't slip past the limit.
    family = await lock_children(db, actor.parent_id)
    if not family:
        raise NoChildrenError
    now = clock.now()
    # One wait for all. Otherwise "not quite" and "wait" would tell a right PIN from a wrong one.
    paused_until = max((it.pin_paused_until for it in family if it.pin_paused_until), default=now)
    if paused_until > now:
        raise PinPausedError(paused_until - now)
    found = [it for it in await _with_pin(family, pin) if child_id in (None, it.id)]
    if not found:
        pause = _count_a_wrong_try(family, now)
        await db.commit()
        raise WrongPinError(pause)
    if len(found) > 1:
        return found
    [child] = found
    # Only theirs. With their own PIN in between, they could try their brother's for ever.
    child.wrong_pins = 0
    lasts = limits.CHILD_STAYS_IN
    key = await start_session(db, response, actor.device_id, "child", lasts, child.id)
    await db.commit()
    return Entered(child=child, key=key)


async def _with_pin(family: Sequence[Child], pin: str) -> list[Child]:
    hashes = [it.pin_hash for it in family]
    hashes += [_NOBODYS_HASH] * (MAX_CHILDREN - len(family))
    checks = [asyncio.to_thread(verify_secret, pin, it) for it in hashes]
    return list(compress(family, await asyncio.gather(*checks)))


def _count_a_wrong_try(family: Sequence[Child], now: datetime) -> timedelta | None:
    """Nobody said whose PIN it was meant to be, so it counts for each of them.

    Not for ever, though: a child who hardly plays would keep everyone's mistakes of a month.
    """
    pause = None
    for child in family:
        last = child.pin_paused_until
        is_old = last is not None and now - last > limits.WRONG_PINS_COUNT_FOR
        child.wrong_pins = 1 if is_old else child.wrong_pins + 1
        child.pin_paused_until = now
        if child.wrong_pins >= limits.WRONG_PINS_ALLOWED:
            pause = limits.PIN_PAUSE_LASTS
            child.wrong_pins = 0
            child.pin_paused_until = now + pause
    return pause


async def set_pin(db: AsyncSession, parent_id: UUID, child_id: UUID, pin: str) -> None:
    """Whoever is inside with the old PIN is sent out: someone else may have learned it."""
    pin_hash = await asyncio.to_thread(hash_secret, pin)
    # Lock them first. Anyone entering at this moment either finishes, and is then sent out, or
    # waits and needs the new PIN.
    family = await lock_children(db, parent_id)
    child = next((it for it in family if it.id == child_id), None)
    if child is None:
        raise ChildNotFoundError
    child.pin_hash = pin_hash
    for each in family:
        each.wrong_pins = 0
        each.pin_paused_until = None
    await db.execute(delete(Session).where(Session.child_id == child_id))
    await db.commit()
