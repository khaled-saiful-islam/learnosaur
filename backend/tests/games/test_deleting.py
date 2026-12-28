"""A parent deletes a game (SHARE-4), with its shares, its rounds and its prompt."""

import asyncio
from uuid import UUID, uuid4

from httpx import AsyncClient
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.accounts.models import Parent
from app.games.models import Game, GameGoal, Round, Share
from app.making.models import Build
from tests.helpers import (
    Family,
    Kid,
    finish,
    finish_first,
    my_games,
    new_game,
    play,
    share,
    start,
    tries_for,
)
from tests.making.builds import UseParts, made_game

NO_GAME = {"detail": "We can't find that game."}


async def count(db: AsyncSession, table: type[Game | GameGoal | Round | Share]) -> int:
    return await db.scalar(select(func.count()).select_from(table)) or 0


async def test_everything_about_it_goes_and_the_rest_stays(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    parent: Family,
    kid: Kid,
    db: AsyncSession,
) -> None:
    gone, stays = [await new_game(parent, it) for it in ("Times table twins", "Number line-up")]
    for game, title in ((gone, "Times table twins"), (stays, "Number line-up")):
        await share(parent_client, game, kid)
        await play(kids_client, game, title)
    reply = await parent_client.delete(f"/api/games/{gone}")
    assert (reply.status_code, reply.content) == (204, b"")
    assert [it["id"] for it in (await parent_client.get("/api/games")).json()] == [stays]
    assert [it["id"] for it in await my_games(kids_client)] == [stays]
    for table in (Game, GameGoal, Round, Share):
        assert await count(db, table) == 1
    again = await parent_client.delete(f"/api/games/{gone}")
    assert (again.status_code, again.json()) == (404, NO_GAME)


async def test_its_prompt_goes_too(
    parent_client: AsyncClient, dinosaur_list: None, stand_in: UseParts, db: AsyncSession
) -> None:
    """D-26. Another game keeps its own."""
    gone = await made_game(parent_client, prompt="Purple hats")
    await made_game(parent_client, prompt="Green hats")
    await parent_client.delete(f"/api/games/{gone}")
    assert set(await db.scalars(select(Build.prompt))) == {"", "Green hats"}


async def test_another_family_cannot_delete_it(
    strangers_client: AsyncClient, parent_client: AsyncClient, shared_game: str
) -> None:
    for game in (shared_game, str(uuid4())):
        reply = await strangers_client.delete(f"/api/games/{game}")
        assert (reply.status_code, reply.json()) == (404, NO_GAME)
    assert (await parent_client.get(f"/api/games/{shared_game}")).status_code == 200


async def test_deleting_it_while_a_child_plays(
    parent_client: AsyncClient, kids_client: AsyncClient, shared_game: str
) -> None:
    round_id = str(uuid4())
    await start(kids_client, shared_game, round_id)
    assert (await parent_client.delete(f"/api/games/{shared_game}")).status_code == 204
    reply = await finish(kids_client, round_id, tries_for("Rounding nests"))
    assert (reply.status_code, reply.json()) == (404, NO_GAME)


async def test_everything_at_once(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    brothers_client: AsyncClient,
    kid: Kid,
    brother: Kid,
    shared_game: str,
    db: AsyncSession,
) -> None:
    await share(parent_client, shared_game, kid, brother)
    replies = await asyncio.gather(
        *(play(device, shared_game) for device in (kids_client, brothers_client) for _ in range(5)),
        *(share(parent_client, shared_game, *kids) for kids in ([kid], [kid, brother]) * 3),
        *(parent_client.delete(f"/api/games/{shared_game}") for _ in range(3)),
        *(play(kids_client, shared_game) for _ in range(5)),
    )
    assert {it.status_code for it in replies} <= {200, 204, 404, 409}
    assert sorted(it.status_code for it in replies if it.request.method == "DELETE") == [
        204,
        404,
        404,
    ]
    for table in (Game, Round, Share):
        assert await count(db, table) == 0


async def test_deleting_it_while_the_account_is_deleted(
    parent_client: AsyncClient, parent: Family, shared_game: str, db: AsyncSession
) -> None:
    await db.execute(delete(Parent).where(Parent.id == parent.id))
    reply = await finish_first(db, parent_client.delete(f"/api/games/{shared_game}"))
    assert (reply.status_code, reply.json()["detail"]) == (401, "Sign in first.")
    assert await db.get(Game, UUID(shared_game)) is None
