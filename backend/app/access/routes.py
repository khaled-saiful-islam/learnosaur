from collections.abc import Sequence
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
    password_replies,
    sign_in_first,
)
from app.accounts.schemas import ConfirmPassword, Email
from app.children.models import Child
from app.children.schemas import ChildCard, Pin
from app.children.service import ChildNotFoundError, list_children
from app.db import Database

router = APIRouter(prefix="/api", tags=["access"])


class SignIn(BaseModel):
    email: Email
    password: Annotated[str, Field(min_length=1, max_length=128)]


class EnterAsChild(BaseModel):
    child_id: UUID
    pin: Pin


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


@router.post("/auth/sign-in", status_code=status.HTTP_204_NO_CONTENT)
async def sign_in(
    details: SignIn, db: Database, response: Response, device_token: DeviceToken = None
) -> None:
    with password_replies(wrong="That email and password don't match."):
        parent = await service.check_password(db, details.email, details.password)
    await service.link_device(db, response, parent, device_token)
    await db.commit()


@router.post("/auth/sign-out", status_code=status.HTTP_204_NO_CONTENT)
async def sign_out(db: Database, response: Response, device_token: DeviceToken = None) -> None:
    await service.unlink_device(db, response, device_token)


@router.get("/device/children", response_model=list[ChildCard])
async def whos_playing(device: LinkedDevice, db: Database) -> Sequence[Child]:
    return await list_children(db, device.parent_id)


@router.post("/child-session", status_code=status.HTTP_204_NO_CONTENT)
async def enter_as_child(
    details: EnterAsChild, device: LinkedDevice, db: Database, response: Response
) -> None:
    try:
        await pins.enter_as_child(db, response, device, details.child_id, details.pin)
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
    except ChildNotFoundError as error:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "We can't find that child.") from error
    except service.DeviceGoneError as error:
        raise sign_in_first() from error


@router.delete("/child-session", status_code=status.HTTP_204_NO_CONTENT)
async def leave_childs_area(device: LinkedDevice, db: Database) -> None:
    await service.end_session(db, device.device_id, "child")


@router.post("/handover", status_code=status.HTTP_204_NO_CONTENT)
async def hand_over(device: LinkedDevice, db: Database) -> None:
    """The parent gives the device to the children. It stays linked to the family."""
    await service.end_session(db, device.device_id, "parent")


@router.post("/parent-session", status_code=status.HTTP_204_NO_CONTENT)
async def open_parent_area(
    confirm: ConfirmPassword, device: LinkedDevice, db: Database, response: Response
) -> None:
    with password_replies(wrong="That password isn't right."):
        await service.open_parent_area(db, response, device, confirm.password)
