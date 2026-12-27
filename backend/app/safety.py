"""Rules for every request and reply."""

from collections.abc import Awaitable, Callable
from urllib.parse import urlsplit

from fastapi import Request, Response, status
from fastapi.responses import JSONResponse

READ_ONLY = {"GET", "HEAD", "OPTIONS"}
MAX_BODY_BYTES = 100_000


def _from_another_site(request: Request) -> bool:
    """Browsers always say where a change comes from. Compare it with the address they called."""
    origin = request.headers.get("origin")
    return origin is not None and urlsplit(origin).netloc != request.headers.get("host")


def _refusal(request: Request) -> tuple[int, str] | None:
    if request.method in READ_ONLY:
        return None
    if _from_another_site(request):
        return status.HTTP_403_FORBIDDEN, "This request came from another site."
    if "transfer-encoding" in request.headers:
        return status.HTTP_411_LENGTH_REQUIRED, "This request doesn't say how long it is."
    if int(request.headers.get("content-length", "0")) > MAX_BODY_BYTES:
        return status.HTTP_413_CONTENT_TOO_LARGE, "That's too long."
    return None


async def protect(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    if refusal := _refusal(request):
        code, reason = refusal
        return JSONResponse({"detail": reason}, status_code=code)
    response = await call_next(request)
    # Family data must not stay in the browser after someone signs out or hands over the device.
    response.headers["Cache-Control"] = "no-store"
    return response
