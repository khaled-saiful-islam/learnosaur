from datetime import timedelta
from math import ceil
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException, Response, status
from pydantic import BaseModel, Field

from app.access import pins, service
from app.access.deps import (
    CurrentActor,
    DeviceToken,
    LinkedDevice,
    SignedInParent,
    password_replies,
    sign_in_first,
)
from app.accounts.schemas import ConfirmPassword, Email, PagesHalf
from app.children.models import Child
from app.children.schemas import ChildCard, Pin
from app.db import Database

router = APIRouter(prefix="/api", tags=["access"])


class SignIn(BaseModel):
    email: Email
    password: Annotated[str, Field(min_length=1, max_length=128)]


class EnterAsChild(BaseModel):
    pin: Pin
    child_id: UUID | None = None
    """Only if two have the same PIN, and we asked who it is"""


class AtTheDoor(BaseModel):
    """`child` is in, once the page has stored its half of the key. Or two have this PIN."""

    key: str | None = None
    child: ChildCard | None = None
    same_pin: list[ChildCard] = []


class Me(BaseModel):
    role: Literal["guest", "device", "parent", "child"]
    child: ChildCard | None = None


def wait_for(pause: timedelta | None) -> dict[str, str]:
    """Tell the screen how many seconds to count down."""
    return {"Retry-After": str(ceil(pause.total_seconds()))} if pause else {}


@router.get("/me")
async def me(actor: CurrentActor, db: Database) -> Me:
    if actor is None:
        return Me(role="guest")
    if actor.role != "child":
        return Me(role=actor.role)
    child = await db.get(Child, actor.child_id)
    if child is None:
        # Deleted a moment ago, so their session has ended too.
        return Me(role="device")
    return Me(role="child", child=ChildCard.model_validate(child))


@router.post("/auth/sign-in")
async def sign_in(
    details: SignIn, db: Database, response: Response, device_token: DeviceToken = None
) -> PagesHalf:
    with password_replies(wrong="That email and password don't match."):
        parent = await service.check_password(db, details.email, details.password, device_token)
    linked = await service.link_device(db, response, parent, device_token)
    await db.commit()
    return PagesHalf(key=linked.key, is_new_here=linked.is_new)


@router.post("/auth/sign-out", status_code=status.HTTP_204_NO_CONTENT)
async def sign_out(actor: CurrentActor, db: Database) -> None:
    """The parent signs out, or gives the device to the children. A PIN still opens it, and until
    then it shows no names (D-31)."""
    if actor:
        await service.end_session(db, actor.device_id, "parent")


@router.delete("/device", status_code=status.HTTP_204_NO_CONTENT)
async def forget_device(actor: SignedInParent, db: Database, response: Response) -> None:
    """For a borrowed device. Only the parent may: a child could lock everyone out."""
    await service.unlink_device(db, response, actor.device_id)


@router.post("/child-session")
async def enter_as_child(
    details: EnterAsChild, device: LinkedDevice, db: Database, response: Response
) -> AtTheDoor:
    try:
        entered = await pins.enter_as_child(db, response, device, details.pin, details.child_id)
    except pins.WrongPinError as error:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, "Not quite. Try again.", wait_for(error.pause)
        ) from error
    except pins.PinPausedError as error:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Too many tries. Wait 1 minute.",
            wait_for(error.pause),
        ) from error
    except pins.NoChildrenError as error:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND, "Ask your parent to add you first."
        ) from error
    except service.DeviceGoneError as error:
        raise sign_in_first() from error
    if isinstance(entered, pins.Entered):
        return AtTheDoor(key=entered.key, child=ChildCard.model_validate(entered.child))
    return AtTheDoor(same_pin=[ChildCard.model_validate(it) for it in entered])


@router.delete("/child-session", status_code=status.HTTP_204_NO_CONTENT)
async def leave_childs_area(device: LinkedDevice, db: Database) -> None:
    await service.end_session(db, device.device_id, "child")


@router.post("/parent-session")
async def open_parent_area(
    confirm: ConfirmPassword, device: LinkedDevice, db: Database, response: Response
) -> PagesHalf:
    with password_replies(wrong="That password isn't right."):
        return PagesHalf(key=await service.open_parent_area(db, response, device, confirm.password))
