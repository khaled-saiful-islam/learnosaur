"""Small helpers that read like what a person does."""

import asyncio
from collections.abc import Coroutine
from dataclasses import dataclass
from typing import Any
from uuid import UUID

from httpx import AsyncClient, Response
from sqlalchemy.ext.asyncio import AsyncSession

PASSWORD = "dino-eggs-42"


@dataclass(frozen=True)
class Family:
    id: UUID
    email: str
    password: str = PASSWORD


async def sign_up(client: AsyncClient, **changes: Any) -> Response:
    body = {"email": "mum@mail.com", "password": PASSWORD, "consent": True, **changes}
    return await client.post("/api/auth/sign-up", json=body)


async def sign_in(client: AsyncClient, parent: Family, **changes: Any) -> Response:
    body = {"email": parent.email, "password": parent.password, **changes}
    return await client.post("/api/auth/sign-in", json=body)


def leave_page(client: AsyncClient) -> None:
    """The parent went elsewhere before the reply came, so no page stored its half of the key."""
    client.cookies.delete("learnosaur_page")


async def role(client: AsyncClient) -> str:
    return str((await client.get("/api/me")).json()["role"])


async def add_child(client: AsyncClient, **changes: Any) -> Response:
    body = {"nickname": "Aina", "year": 3, "avatar": "trike", "pin": "1234", **changes}
    return await client.post("/api/children", json=body)


async def finish_first[T](db: AsyncSession, request: Coroutine[Any, Any, T]) -> T:
    """Send a request while `db` has unsaved changes, then save them.

    This forces two people to act at the same moment, so the test doesn't depend on luck.
    """
    task = asyncio.create_task(request)
    await asyncio.wait({task}, timeout=0.3)
    await db.commit()
    return await task


@dataclass(frozen=True)
class Kid:
    id: str
    nickname: str
    pin: str


async def new_kid(client: AsyncClient, nickname: str = "Aina", pin: str = "1234") -> Kid:
    reply = await add_child(client, nickname=nickname, pin=pin)
    return Kid(id=reply.json()["id"], nickname=nickname, pin=pin)


async def enter(client: AsyncClient, kid: Kid, pin: str | None = None) -> Response:
    """Tap a child's avatar and type a PIN: their own, unless you say otherwise."""
    body = {"child_id": kid.id, "pin": kid.pin if pin is None else pin}
    return await client.post("/api/child-session", json=body)


async def hand_over(client: AsyncClient) -> Response:
    return await client.post("/api/handover")


async def to_parent(client: AsyncClient, password: str) -> Response:
    return await client.post("/api/parent-session", json={"password": password})
