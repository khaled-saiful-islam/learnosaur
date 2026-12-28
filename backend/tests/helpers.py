"""Small helpers that read like what a person does."""

import asyncio
from collections.abc import Coroutine
from dataclasses import dataclass
from typing import Any
from uuid import UUID, uuid4

from httpx import AsyncClient, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import SessionFactory
from app.games.content import questions
from app.games.samples import SAMPLES, Sample
from app.games.service import add_sample
from app.syllabus.load import DATA, load
from app.syllabus.service import goals_for_games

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
    """What both "Children's area" and "Sign out" do."""
    return await client.post("/api/auth/sign-out")


async def to_parent(client: AsyncClient, password: str) -> Response:
    return await client.post("/api/parent-session", json={"password": password})


def sample(title: str) -> Sample:
    return next(it for it in SAMPLES if it.title == title)


async def new_game(family: Family, title: str = "Rounding nests") -> str:
    """One of our samples, as if this parent had made it. Returns its ID."""
    async with SessionFactory() as db:
        details = sample(title)
        has_goals = any(it.goal for it in questions(details.content))
        if has_goals and not await goals_for_games(db, "maths", details.year):
            await load(db, DATA)
        game = await add_sample(db, family.id, details)
        await db.commit()
        return str(game.id)


async def share(client: AsyncClient, game_id: str, *kids: Kid) -> Response:
    """Share a game with these children and nobody else, after looking who has it now."""
    game = (await client.get(f"/api/games/{game_id}")).json()
    return await share_after(client, game_id, game.get("shared_with", []), *kids)


async def share_after(client: AsyncClient, game_id: str, seen: list[str], *kids: Kid) -> Response:
    """The same, from a screen that was opened when these children had it."""
    body = {"child_ids": [kid.id for kid in kids], "instead_of": seen}
    return await client.put(f"/api/games/{game_id}/shares", json=body)


async def start(client: AsyncClient, game_id: str, round_id: str | None = None) -> Response:
    body = {"id": round_id or str(uuid4())}
    return await client.post(f"/api/child/games/{game_id}/rounds", json=body)


async def finish(client: AsyncClient, round_id: str, tries: Any) -> Response:
    return await client.put(f"/api/child/rounds/{round_id}", json={"tries": tries})


def tries_for(title: str, wrong: int = 0) -> dict[str, int]:
    """A whole game played, with this many items not right first time."""
    content = sample(title).content
    return {it.id: 2 if number < wrong else 1 for number, it in enumerate(questions(content))}


async def play(
    client: AsyncClient, game_id: str, title: str = "Rounding nests", wrong: int = 0
) -> Response:
    """A whole round, from start to finish."""
    round_id = str(uuid4())
    await start(client, game_id, round_id)
    return await finish(client, round_id, tries_for(title, wrong))


async def my_games(client: AsyncClient) -> list[dict[str, Any]]:
    """What a child sees on their home."""
    games: list[dict[str, Any]] = (await client.get("/api/child/home")).json()["games"]
    return games
