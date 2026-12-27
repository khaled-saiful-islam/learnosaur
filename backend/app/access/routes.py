from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Response, status
from pydantic import BaseModel, Field

from app.access import service
from app.access.deps import CurrentActor, DeviceToken
from app.accounts.schemas import Email
from app.db import Database

router = APIRouter(prefix="/api", tags=["access"])


class SignIn(BaseModel):
    email: Email
    password: Annotated[str, Field(min_length=1, max_length=128)]


class Me(BaseModel):
    role: Literal["guest", "device", "parent", "child"]
    child: None = None


@router.get("/me")
async def me(actor: CurrentActor) -> Me:
    return Me(role=actor.role if actor else "guest")


@router.post("/auth/sign-in", status_code=status.HTTP_204_NO_CONTENT)
async def sign_in(
    details: SignIn, db: Database, response: Response, device_token: DeviceToken = None
) -> None:
    try:
        parent = await service.check_password(db, details.email, details.password)
    except service.WrongPasswordError as error:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, "That email and password don't match."
        ) from error
    except service.TooManyTriesError as error:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS, "Too many wrong tries. Wait 15 minutes."
        ) from error
    await service.link_device(db, response, parent, device_token)
    await db.commit()


@router.post("/auth/sign-out", status_code=status.HTTP_204_NO_CONTENT)
async def sign_out(db: Database, response: Response, device_token: DeviceToken = None) -> None:
    await service.unlink_device(db, response, device_token)
