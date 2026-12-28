"""Friendly replies when something is wrong. The detail goes to the log, not to the person."""

import logging
import traceback
from collections.abc import Awaitable, Callable

from fastapi import FastAPI, Request, Response, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

logger = logging.getLogger(__name__)


def log_where(what: str, error: BaseException) -> None:
    """Log where it broke, but not the error's own text, which can contain personal data."""
    where = "".join(traceback.format_tb(error.__traceback__))
    logger.error("%s failed: %s\n%s", what, type(error).__name__, where)


async def invalid_input(_: Request, error: Exception) -> JSONResponse:
    """Name the fields that are wrong. FastAPI's own reply would also repeat passwords and PINs."""
    if not isinstance(error, RequestValidationError):
        raise error
    # In broken JSON the location is a position in the text, not a field.
    fields = {part for item in error.errors() for part in item["loc"][1:2] if isinstance(part, str)}
    return JSONResponse(
        {"detail": "Check what you entered and try again.", "fields": sorted(fields)},
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
    )


async def our_fault(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    try:
        return await call_next(request)
    except Exception as error:
        log_where(f"{request.method} {request.url.path}", error)
        return JSONResponse(
            {"detail": "Something went wrong on our side. Try again in a minute."},
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


def add_error_replies(app: FastAPI) -> None:
    app.add_exception_handler(RequestValidationError, invalid_input)
    app.middleware("http")(our_fault)
