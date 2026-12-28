"""Ten games in 24 hours and never eleven, and 30 tries for them (COST-1)."""

import asyncio
from datetime import datetime, timedelta

import pytest
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.games.models import Game
from tests.conftest import Clock
from tests.helpers import Family, sign_in
from tests.making.builds import Puppet, UseParts, all_over, build, left, made_game, outcome, wish

pytestmark = pytest.mark.usefixtures("dinosaur_list")


async def what_is_left(client: AsyncClient) -> tuple[int, datetime | None]:
    body = (await client.get("/api/builds/left")).json()
    assert set(body) == {"left", "next_at"}
    return body["left"], datetime.fromisoformat(body["next_at"]) if body["next_at"] else None


async def test_each_game_comes_back_a_day_after_it_was_made(
    parent_client: AsyncClient, parent: Family, stand_in: UseParts, clock: Clock
) -> None:
    await sign_in(parent_client, parent)
    assert await what_is_left(parent_client) == (10, None)
    first = clock.time
    for number in range(10):
        await made_game(parent_client)
        assert await what_is_left(parent_client) == (9 - number, first + timedelta(hours=24))
        clock.move(minutes=10)

    refused = await build(parent_client)
    assert refused.status_code == 429
    assert refused.json()["detail"].startswith("You've made 10 games.")
    # 100 minutes have gone by.
    assert refused.headers["Retry-After"] == str((24 * 60 - 100) * 60)

    clock.move(minutes=24 * 60 - 100, seconds=-1)
    await sign_in(parent_client, parent)
    refused = await build(parent_client)
    assert (refused.status_code, refused.headers["Retry-After"]) == (429, "1")
    clock.move(seconds=1)
    assert await what_is_left(parent_client) == (1, first + timedelta(hours=24, minutes=10))
    await made_game(parent_client)
    assert (await build(parent_client)).status_code == 429


async def test_many_at_the_same_moment(
    parent_client: AsyncClient,
    other_client: AsyncClient,
    parent: Family,
    stand_in: UseParts,
    db: AsyncSession,
) -> None:
    """Two parents, on two devices. The ones that are still being made count too."""
    await sign_in(other_client, parent)
    puppet = Puppet()
    stand_in(make=puppet.make)
    for _ in range(3):
        assert (await build(parent_client)).status_code == 201
    replies = await asyncio.gather(
        *(build(device) for device in (parent_client, other_client) for _ in range(6))
    )
    assert sorted(it.status_code for it in replies) == [201] * 7 + [429] * 5
    assert await left(parent_client) == 0
    puppet.go_on.set()
    await all_over()
    assert await db.scalar(select(func.count()).select_from(Game)) == 10
    assert (await build(other_client)).status_code == 429


@pytest.mark.parametrize("prompt", ["refuse", "fail", "break"])
async def test_no_game_costs_nothing(
    parent_client: AsyncClient, stand_in: UseParts, prompt: str
) -> None:
    for _ in range(9):
        await made_game(parent_client)
    for _ in range(3):
        await outcome(parent_client, prompt=prompt)
    assert await left(parent_client) == 1
    await made_game(parent_client)
    assert (await build(parent_client)).status_code == 429


async def test_asking_again_for_the_tenth_is_not_an_eleventh(
    parent_client: AsyncClient, stand_in: UseParts
) -> None:
    for _ in range(9):
        await made_game(parent_client)
    tenth = wish()
    for expected in (201, 200, 200):
        assert (await parent_client.post("/api/builds", json=tenth)).status_code == expected


async def test_deleting_a_game_does_not_give_a_new_one(
    parent_client: AsyncClient, stand_in: UseParts
) -> None:
    for _ in range(10):
        game_id = await made_game(parent_client)
        assert (await parent_client.delete(f"/api/games/{game_id}")).status_code == 204
    assert (await build(parent_client)).status_code == 429


async def test_another_family_has_its_own_ten(
    parent_client: AsyncClient, strangers_client: AsyncClient, stand_in: UseParts
) -> None:
    for _ in range(10):
        await made_game(parent_client)
    assert await what_is_left(strangers_client) == (10, None)
    await made_game(strangers_client)


async def tried(client: AsyncClient, times: int) -> None:
    for _ in range(times):
        await outcome(client, prompt="refuse")


async def test_a_parent_can_try_thirty_times_a_day(
    parent_client: AsyncClient, parent: Family, stand_in: UseParts, clock: Clock
) -> None:
    """A game that's refused or fails isn't one of the ten, but it costs us money (D-28)."""
    await sign_in(parent_client, parent)
    first = clock.time
    await tried(parent_client, 1)
    clock.move(minutes=10)
    await tried(parent_client, 28)
    assert await what_is_left(parent_client) == (1, None)
    await made_game(parent_client)
    assert await what_is_left(parent_client) == (0, first + timedelta(hours=24))

    refused = await build(parent_client)
    assert refused.status_code == 429
    assert refused.json()["detail"].startswith("You've asked for 30 games.")
    assert refused.headers["Retry-After"] == str((24 * 60 - 10) * 60)

    clock.move(minutes=24 * 60 - 10)
    await sign_in(parent_client, parent)
    assert (await what_is_left(parent_client))[0] == 1
    assert (await build(parent_client)).status_code == 201


async def test_when_both_are_used_it_waits_for_the_last_one(
    parent_client: AsyncClient, parent: Family, stand_in: UseParts, clock: Clock
) -> None:
    await sign_in(parent_client, parent)
    await tried(parent_client, 20)
    clock.move(minutes=10)
    for _ in range(10):
        await made_game(parent_client)
    # The tries come back first, but without a game that's no use.
    assert await what_is_left(parent_client) == (0, clock.time + timedelta(hours=24))
    assert (await build(parent_client)).json()["detail"].startswith("You've made 10 games.")


async def test_many_tries_at_the_same_moment(
    parent_client: AsyncClient, stand_in: UseParts
) -> None:
    await tried(parent_client, 27)
    replies = await asyncio.gather(*(build(parent_client, prompt="refuse") for _ in range(6)))
    assert sorted(it.status_code for it in replies) == [201] * 3 + [429] * 3
    await all_over()
