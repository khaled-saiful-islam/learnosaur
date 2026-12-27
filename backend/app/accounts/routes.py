from fastapi import APIRouter, HTTPException, Response, status

from app.access.deps import DeviceToken
from app.access.service import link_device
from app.accounts import service
from app.accounts.schemas import SignUp
from app.db import Database

router = APIRouter(prefix="/api/auth", tags=["accounts"])


@router.post("/sign-up", status_code=status.HTTP_201_CREATED)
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
