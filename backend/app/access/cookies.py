from fastapi import Response

from app.config import settings

DEVICE = "learnosaur_device"
SESSION = "learnosaur_session"


def set_cookie(response: Response, name: str, token: str, max_age: int) -> None:
    response.set_cookie(
        name, token, max_age=max_age, httponly=True, secure=settings.cookie_secure, samesite="lax"
    )


def clear_cookies(response: Response) -> None:
    for name in (DEVICE, SESSION):
        response.delete_cookie(name, httponly=True, secure=settings.cookie_secure, samesite="lax")
