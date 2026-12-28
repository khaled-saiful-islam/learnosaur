"""Our rules for a new game can change later. A family's older games must still open and play."""

from typing import Any
from uuid import UUID

from httpx import AsyncClient
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from app.games.models import Game
from tests.helpers import finish, sample, start


async def make_older(db: AsyncSession, game_id: str) -> dict[str, Any]:
    """Three questions, as if that had been enough when the game was made."""
    content = sample("Rounding nests").content.model_dump(mode="json")
    older = {**content, "groups": content["groups"][:1], "items": content["items"][:3]}
    older["groups"].append({"id": "g90", "label": "90"})
    older["items"].append({"id": "i90", "text": "90", "group": "g90", "why": "It's 90."})
    await db.execute(update(Game).where(Game.id == UUID(game_id)).values(content=older))
    await db.commit()
    return older


async def test_a_game_that_is_shorter_than_new_ones(
    db: AsyncSession, parent_client: AsyncClient, kids_client: AsyncClient, shared_game: str
) -> None:
    older = await make_older(db, shared_game)
    opened = await parent_client.get(f"/api/games/{shared_game}")
    assert opened.status_code == 200
    assert len(opened.json()["content"]["items"]) == 4
    assert (await start(kids_client, shared_game, str(UUID(int=7)))).status_code == 201
    tries = {item["id"]: 1 for item in older["items"]}
    assert (await finish(kids_client, str(UUID(int=7)), tries)).json() == {
        "stars": 3,
        "best_stars": 3,
    }
    # There's no key in the tests, so there's no voice. A 404 would mean the words weren't found.
    voice = await kids_client.get(f"/api/voice/{shared_game}", params={"text": "It's 90."})
    assert voice.status_code == 503
