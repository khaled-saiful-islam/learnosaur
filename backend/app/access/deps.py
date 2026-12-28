"""What a route can ask for: who is using the app, and whether that's enough."""

from collections.abc import Iterator
from contextlib import contextmanager
from typing import Annotated

from fastapi import Cookie, Depends, HTTPException, status

from app.access import cookies
from app.access.service import (
    Actor,
    DeviceGoneError,
    TooManyTriesError,
    WrongPasswordError,
    find_actor,
)
from app.db import Database

DeviceToken = Annotated[str | None, Cookie(alias=cookies.DEVICE)]
SessionToken = Annotated[str | None, Cookie(alias=cookies.SESSION)]
PageToken = Annotated[str | None, Cookie(alias=cookies.PAGE)]


async def current_actor(
    db: Database,
    device_token: DeviceToken = None,
    session_token: SessionToken = None,
    page_token: PageToken = None,
) -> Actor | None:
    return await find_actor(db, device_token, session_token, page_token)


CurrentActor = Annotated[Actor | None, Depends(current_actor)]


def sign_in_first() -> HTTPException:
    return HTTPException(status.HTTP_401_UNAUTHORIZED, "Sign in first.")


def _require(actor: Actor | None, *roles: str) -> Actor:
    if actor is None:
        raise sign_in_first()
    if actor.role not in roles:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "You can't open this from here.")
    return actor


def require_device(actor: CurrentActor) -> Actor:
    """Any browser linked to a family, whoever is using it."""
    return _require(actor, "device", "parent", "child")


def require_parent(actor: CurrentActor) -> Actor:
    return _require(actor, "parent")


def require_child(actor: CurrentActor) -> Actor:
    return _require(actor, "child")


def require_player(actor: CurrentActor) -> Actor:
    return _require(actor, "parent", "child")


SignedInParent = Annotated[Actor, Depends(require_parent)]
SignedInChild = Annotated[Actor, Depends(require_child)]
SignedInPlayer = Annotated[Actor, Depends(require_player)]
LinkedDevice = Annotated[Actor, Depends(require_device)]


@contextmanager
def password_replies(wrong: str) -> Iterator[None]:
    """What to say when a password check fails. `wrong` is the message for a wrong password."""
    try:
        yield
    except WrongPasswordError as error:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, wrong) from error
    except TooManyTriesError as error:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS, "Too many wrong tries. Wait 15 minutes."
        ) from error
    except DeviceGoneError as error:
        raise sign_in_first() from error
