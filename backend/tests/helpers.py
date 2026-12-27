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
