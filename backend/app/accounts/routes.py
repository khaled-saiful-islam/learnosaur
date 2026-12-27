from fastapi import APIRouter, HTTPException, Response, status

from app.access import cookies
from app.access.deps import DeviceToken, SignedInParent
from app.access.service import TooManyTriesError, WrongPasswordError, link_device
from app.accounts import service
from app.accounts.schemas import ConfirmPassword, SignUp
from app.db import Database

router = APIRouter(prefix="/api", tags=["accounts"])


@router.post("/auth/sign-up", status_code=status.HTTP_201_CREATED)
async def sign_up(
    details: SignUp, db: Database, response: Response, device_token: DeviceToken = None
) -> None:
    try:
        parent = await service.create_parent(db, details.email, details.password)
    except service.EmailTakenError as error:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "This email already has an account. Sign in instead."
        ) from error
    await link_device(db, response, parent, device_token)
    await db.commit()


@router.delete("/account", status_code=status.HTTP_204_NO_CONTENT)
async def delete_account(
    confirm: ConfirmPassword, actor: SignedInParent, db: Database, response: Response
) -> None:
    """The password is asked again, in case someone else has picked up the device."""
    try:
        await service.delete_account(db, actor.parent_id, confirm.password)
    except WrongPasswordError as error:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "That password isn't right.") from error
    except TooManyTriesError as error:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS, "Too many wrong tries. Wait 15 minutes."
        ) from error
    cookies.clear_cookies(response)
