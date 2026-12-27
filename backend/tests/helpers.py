"""Small helpers that read like what a person does."""

from dataclasses import dataclass
from typing import Any
from uuid import UUID

from httpx import AsyncClient, Response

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
