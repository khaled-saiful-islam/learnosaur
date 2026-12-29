"""Small ready-made games of our own, for Dinosaur School. The real ones are in `app/bank/games`."""

import json
from pathlib import Path
from typing import Any

from httpx import AsyncClient, Response
from sqlalchemy import select

from app.bank.load import load
from app.bank.models import BankGame
from app.db import SessionFactory
from tests.syllabus.dinosaur import BONES, HOLES, ROARS, STOMPS, Raw

STOMP, BONE, HOLE, ROAR = STOMPS["code"], BONES["code"], HOLES["code"], ROARS["code"]


def question(number: int, goal: str | None) -> Raw:
    asked = {
        "id": f"q{number}",
        "ask": f"{number} + 1",
        "choices": [str(number + 1), str(number + 2)],
        "answer": 0,
        "why": f"One more than {number} is {number + 1}.",
    }
    return asked if goal is None else {**asked, "goal": goal}


def quick(title: str, *goals: str | None, count: int = 12, **changes: Any) -> Raw:
    """What's in one file: a game for Year 1 whose questions take these goals in turn."""
    codes = goals or (STOMP,)
    asked = [question(n, codes[(n - 1) % len(codes)]) for n in range(1, count + 1)]
    return {
        "title": title,
        "subject": "maths",
        "year": 1,
        "level": "easy",
        "read_by": ["lead", "qa"],
        "content": {"type": "quick", "items": asked},
        **changes,
    }


def with_question(game: Raw, number: int, **changes: Any) -> Raw:
    """The same file with something else in one question."""
    items = [
        {**it, **changes} if it["id"] == f"q{number}" else it for it in game["content"]["items"]
    ]
    return {**game, "content": {**game["content"], "items": items}}


def write(folder: Path, games: dict[str, Raw]) -> None:
    """Exactly these files, and nothing that was there before"""
    folder.mkdir(exist_ok=True)
    for old in folder.glob("*.json"):
        old.unlink()
    for slug, raw in games.items():
        (folder / f"{slug}.json").write_text(json.dumps(raw))


async def load_bank(folder: Path, games: dict[str, Raw]) -> None:
    """What a server does when it starts, with these files in its folder."""
    write(folder, games)
    async with SessionFactory() as db:
        await load(db, folder)


async def bank_id(slug: str) -> str:
    async with SessionFactory() as db:
        return str((await db.scalars(select(BankGame.id).where(BankGame.slug == slug))).one())


async def bank(client: AsyncClient, **asked: Any) -> dict[str, Any]:
    reply = await client.get("/api/bank", params=asked)
    assert reply.status_code == 200, reply.text
    body: dict[str, Any] = reply.json()
    return body


async def titles(client: AsyncClient, **asked: Any) -> list[str]:
    return [it["title"] for it in (await bank(client, **asked))["games"]]


async def take(client: AsyncClient, game_id: str, *child_ids: str) -> Response:
    """Put it in these nests"""
    return await client.post(f"/api/bank/{game_id}/copy", json={"child_ids": list(child_ids)})
