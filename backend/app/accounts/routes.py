from fastapi import APIRouter, HTTPException, Response, status

from app.access import cookies
from app.access.deps import DeviceToken, SignedInParent, password_replies
from app.access.service import link_device
from app.accounts import service
from app.accounts.schemas import ConfirmPassword, PagesHalf, SignUp
from app.db import Database
from app.voice.sounds import OurVoice, forget

router = APIRouter(prefix="/api", tags=["accounts"])


@router.post("/auth/sign-up", status_code=status.HTTP_201_CREATED)
async def sign_up(
    details: SignUp, db: Database, response: Response, device_token: DeviceToken = None
) -> PagesHalf:
    try:
        parent = await service.create_parent(db, details.email, details.password)
    except service.EmailTakenError as error:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "This email already has an account. Sign in instead."
        ) from error
    linked = await link_device(db, response, parent, device_token)
    await db.commit()
    return PagesHalf(key=linked.key, is_new_here=linked.is_new)


@router.delete("/account", status_code=status.HTTP_204_NO_CONTENT)
async def delete_account(
    confirm: ConfirmPassword,
    actor: SignedInParent,
    db: Database,
    response: Response,
    voice: OurVoice,
) -> None:
    """The password is asked again, in case someone else has picked up the device."""
    with password_replies(wrong="That password isn't right."):
        words = await service.delete_account(db, actor, confirm.password)
    cookies.clear_cookies(response)
    await forget(db, voice, words)
