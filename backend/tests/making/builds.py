"""What a parent does on the page "Make a game"."""

import asyncio
from collections.abc import Awaitable, Callable
from typing import Any, Literal, Protocol
from uuid import uuid4

from httpx import AsyncClient, Response

from app.making import running
from app.making.parts import Failed, Made, Refused, Wish
from tests.making import stand_in
from tests.syllabus.dinosaur import BONES, ROARS, STOMPS

STOMP, BONE, ROAR = STOMPS["code"], BONES["code"], ROARS["code"]
Now = Callable[[Literal["writing", "checking"]], Awaitable[None]]


class UseParts(Protocol):
    def __call__(self, **parts: Any) -> None: ...


def wish(**changes: Any) -> dict[str, Any]:
    """A quick game for Year 1, from one goal of Dinosaur School."""
    return {
        "id": str(uuid4()),
        "year": 1,
        "subject": "maths",
        "level": "easy",
        "type": "quick",
        "goals": [STOMP],
        "prompt": "",
        **changes,
    }


async def build(client: AsyncClient, **changes: Any) -> Response:
    return await client.post("/api/builds", json=wish(**changes))


async def how_it_goes(client: AsyncClient, build_id: str) -> dict[str, Any]:
    reply = await client.get(f"/api/builds/{build_id}")
    assert reply.status_code == 200, reply.text
    body: dict[str, Any] = reply.json()
    return body


async def reached(client: AsyncClient, build_id: str, *steps: str) -> dict[str, Any]:
    """Ask again and again, as the page does, until it's at one of these steps."""
    async with asyncio.timeout(5):
        while (it := await how_it_goes(client, build_id))["step"] not in steps:  # noqa: ASYNC110
            await asyncio.sleep(0.01)
    return it


async def ended(client: AsyncClient, build_id: str) -> dict[str, Any]:
    return await reached(client, build_id, "ready", "refused", "failed")


async def all_over() -> None:
    """Wait for the builds themselves, not for what a page can see of them."""
    async with asyncio.timeout(5):
        await asyncio.gather(*running._tasks)


async def outcome(client: AsyncClient, **changes: Any) -> dict[str, Any]:
    """Start a build and wait for its end."""
    reply = await build(client, **changes)
    assert reply.status_code == 201, reply.text
    return await ended(client, reply.json()["id"])


async def made_game(client: AsyncClient, **changes: Any) -> str:
    """Make a game and return its ID."""
    it = await outcome(client, **changes)
    assert it["step"] == "ready", it
    return str(it["game_id"])


async def left(client: AsyncClient) -> int:
    return int((await client.get("/api/builds/left")).json()["left"])


class Puppet:
    """A maker that waits until the test lets it go on."""

    def __init__(self) -> None:
        self.wishes: list[Wish] = []
        self.go_on = asyncio.Event()
        self.here = asyncio.Event()

    async def make(self, wish: Wish, now: Now) -> Made | Refused | Failed:
        self.wishes.append(wish)
        self.here.set()
        await self.go_on.wait()
        return await stand_in.make(wish, now)
