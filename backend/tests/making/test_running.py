"""What can happen to a build while nobody is looking. It always ends."""

import asyncio
from collections.abc import Callable
from datetime import timedelta
from typing import Literal
from uuid import UUID

import pytest
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.exc import OperationalError
from sqlalchemy.ext.asyncio import AsyncSession

from app.games.models import Game
from app.games.samples import NewGame
from app.games.service import add_game
from app.main import app
from app.making import limits, running
from app.making.models import Build
from app.making.parts import Failed, Made, Refused, Wish
from app.making.running import FAILED
from app.making.spending import spend
from tests.conftest import Clock
from tests.helpers import PASSWORD, Family, sign_in
from tests.making import stand_in as actor
from tests.making.builds import (
    Now,
    Puppet,
    UseParts,
    all_over,
    build,
    ended,
    how_it_goes,
    left,
    outcome,
    wish,
)

pytestmark = pytest.mark.usefixtures("dinosaur_list")


async def count_games(db: AsyncSession) -> int:
    return await db.scalar(select(func.count()).select_from(Game)) or 0


async def delete_account(client: AsyncClient) -> int:
    reply = await client.request("DELETE", "/api/account", json={"password": PASSWORD})
    return reply.status_code


@pytest.mark.parametrize("prompt", ["hang", "slow"])
async def test_a_build_that_never_answers_ends(
    parent_client: AsyncClient,
    stand_in: UseParts,
    monkeypatch: pytest.MonkeyPatch,
    prompt: str,
) -> None:
    # Reading may take 20 seconds and making 115. Each of those ends by itself, and says why.
    assert timedelta(seconds=135) < limits.A_BUILD_TAKES_AT_MOST < limits.A_BUILD_IS_LOST_AFTER
    monkeypatch.setattr(limits, "A_BUILD_TAKES_AT_MOST", timedelta(seconds=0.2))
    done = await outcome(parent_client, prompt=prompt)
    assert (done["step"], done["problem"]) == ("failed", FAILED)
    assert await left(parent_client) == 10


@pytest.mark.parametrize("ending", ["too late", "an error", "the server stops"])
async def test_what_a_build_used_before_it_broke_off(
    parent_client: AsyncClient,
    stand_in: UseParts,
    db: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
    ending: str,
) -> None:
    """It cost money all the same."""
    waiting = asyncio.Event()

    async def ask(model: str, tokens: int) -> None:
        spend(model, tokens)

    async def make(wish: Wish, now: Now) -> Made | Refused | Failed:
        await ask("writer", 200)
        await asyncio.gather(ask("checker", 30), ask("checker", 4))
        waiting.set()
        if ending == "an error":
            raise RuntimeError
        await asyncio.Event().wait()
        raise AssertionError

    stand_in(make=make)
    if ending == "too late":
        monkeypatch.setattr(limits, "A_BUILD_TAKES_AT_MOST", timedelta(seconds=0.3))
    await build(parent_client)
    await waiting.wait()
    if ending == "the server stops":
        await running.stop_all()
    await all_over()
    stored = (await db.scalars(select(Build))).one()
    assert (stored.step, stored.tokens) == ("failed", actor.READING.tokens + 234)
    assert stored.models == ["stand-in-reader", "writer", "checker"]


async def test_what_a_part_says_it_used_is_not_counted_twice(
    parent_client: AsyncClient, stand_in: UseParts, db: AsyncSession
) -> None:
    async def make(wish: Wish, now: Now) -> Made | Refused | Failed:
        spend("stand-in-writer", 300)
        return await actor.make(wish, now)

    stand_in(make=make)
    assert (await outcome(parent_client))["step"] == "ready"
    assert await db.scalar(select(Build.tokens)) == 310


async def test_a_build_that_was_running_when_the_server_died(
    parent_client: AsyncClient, parent: Family, db: AsyncSession, clock: Clock
) -> None:
    """Nothing is left of it but its row. After three minutes it has failed, and costs nothing."""
    asked = wish()
    db.add(Build(**{**asked, "prompt": "Bones"}, parent_id=parent.id, step="writing"))
    await db.commit()
    clock.move(minutes=2, seconds=59)
    assert (await how_it_goes(parent_client, asked["id"]))["step"] == "writing"
    assert await left(parent_client) == 9
    clock.move(seconds=1)
    assert await left(parent_client) == 10
    # Asking for it again doesn't start it again.
    for reply in (
        await parent_client.post("/api/builds", json=asked),
        await parent_client.get(f"/api/builds/{asked['id']}"),
    ):
        assert reply.status_code == 200
        assert (reply.json()["step"], reply.json()["problem"]) == ("failed", FAILED)
    stored = (await db.scalars(select(Build).execution_options(populate_existing=True))).one()
    assert (stored.step, stored.prompt) == ("failed", "")


async def test_a_build_we_gave_up_makes_no_game_later(
    parent_client: AsyncClient, stand_in: UseParts, db: AsyncSession, clock: Clock
) -> None:
    """They were told that it failed, and that it didn't count."""
    puppet = Puppet()
    stand_in(make=puppet.make)
    asked = wish()
    await parent_client.post("/api/builds", json=asked)
    await puppet.here.wait()
    clock.move(minutes=3)
    assert (await how_it_goes(parent_client, asked["id"]))["step"] == "failed"
    puppet.go_on.set()
    await all_over()
    assert (await how_it_goes(parent_client, asked["id"]))["step"] == "failed"
    assert await count_games(db) == 0


async def test_too_late_even_if_nobody_looked(
    parent_client: AsyncClient, stand_in: UseParts, db: AsyncSession, clock: Clock
) -> None:
    """Its place among the ten may have been given to another."""

    async def make(wish: Wish, now: Now) -> Made | Refused | Failed:
        made = await actor.make(wish, now)
        clock.move(minutes=3)
        return made

    stand_in(make=make)
    asked = wish()
    await parent_client.post("/api/builds", json=asked)
    await all_over()
    assert (await how_it_goes(parent_client, asked["id"]))["step"] == "failed"
    assert await count_games(db) == 0


async def test_steps_keep_a_build_alive(
    parent_client: AsyncClient, stand_in: UseParts, clock: Clock
) -> None:
    async def make(wish: Wish, now: Now) -> Made | Refused | Failed:
        steps: tuple[Literal["writing", "checking"], ...] = ("checking", "writing")
        for step in steps:
            clock.move(minutes=2)
            await now(step)
        clock.move(minutes=2)
        return await actor.make(wish, now)

    stand_in(make=make)
    assert (await outcome(parent_client))["step"] == "ready"


async def test_a_server_that_stops_says_so_at_once(
    parent_client: AsyncClient, stand_in: UseParts, db: AsyncSession
) -> None:
    puppet = Puppet()
    stand_in(make=puppet.make)
    asked = [wish(prompt="Bones") for _ in range(4)]
    # What the web server does around everything else. It doesn't cancel what's still running.
    async with app.router.lifespan_context(app):
        for it in asked:
            await parent_client.post("/api/builds", json=it)
        await puppet.here.wait()
    for it in asked:
        assert (await how_it_goes(parent_client, it["id"]))["step"] == "failed"
    assert await left(parent_client) == 10
    assert await count_games(db) == 0


async def test_an_account_that_is_deleted_during_a_build(
    parent_client: AsyncClient,
    stand_in: UseParts,
    db: AsyncSession,
    server_log: Callable[[], str],
) -> None:
    puppet = Puppet()
    stand_in(make=puppet.make)
    await build(parent_client)
    await puppet.here.wait()
    assert await delete_account(parent_client) == 204
    puppet.go_on.set()
    await all_over()
    assert await count_games(db) == 0
    assert await db.scalar(select(func.count()).select_from(Build)) == 0
    # It's nobody's fault, so nothing is reported.
    assert "failed:" not in server_log()


async def test_an_account_that_is_deleted_while_a_game_is_being_saved(
    parent_client: AsyncClient,
    stand_in: UseParts,
    db: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
    server_log: Callable[[], str],
) -> None:
    """The deletion waits for the game, and then takes it along. Neither waits for the other."""
    saving, go_on = asyncio.Event(), asyncio.Event()

    async def slowly(db: AsyncSession, parent_id: UUID, details: NewGame) -> Game:
        saving.set()
        await go_on.wait()
        return await add_game(db, parent_id, details)

    monkeypatch.setattr(running, "add_game", slowly)
    await build(parent_client)
    await saving.wait()
    deleting = asyncio.create_task(delete_account(parent_client))
    await asyncio.wait({deleting}, timeout=0.3)
    go_on.set()
    assert await deleting == 204
    await all_over()
    assert await count_games(db) == 0
    assert "failed:" not in server_log()


async def test_an_account_that_is_deleted_while_many_builds_end(
    parent_client: AsyncClient,
    stand_in: UseParts,
    db: AsyncSession,
    server_log: Callable[[], str],
) -> None:
    """Whoever is first, they never wait for each other for ever, and nothing is left behind."""
    puppet = Puppet()
    stand_in(make=puppet.make)
    for _ in range(8):
        await build(parent_client)
    await puppet.here.wait()
    puppet.go_on.set()
    assert await delete_account(parent_client) == 204
    await all_over()
    assert await count_games(db) == 0
    assert await db.scalar(select(func.count()).select_from(Build)) == 0
    assert "failed:" not in server_log()


async def test_a_parent_who_signs_out_finds_the_game_later(
    parent_client: AsyncClient, parent: Family, stand_in: UseParts
) -> None:
    puppet = Puppet()
    stand_in(make=puppet.make)
    asked = wish()
    await parent_client.post("/api/builds", json=asked)
    await puppet.here.wait()
    await parent_client.post("/api/auth/sign-out")
    puppet.go_on.set()
    assert (await parent_client.get(f"/api/builds/{asked['id']}")).status_code == 403
    await all_over()
    await sign_in(parent_client, parent)
    done = await ended(parent_client, asked["id"])
    games = (await parent_client.get("/api/games")).json()
    assert [it["id"] for it in games] == [done["game_id"]]


async def test_a_step_after_the_end_changes_nothing(
    parent_client: AsyncClient, stand_in: UseParts
) -> None:
    left_over: list[Now] = []

    async def make(wish: Wish, now: Now) -> Failed:
        left_over.append(now)
        return Failed()

    stand_in(make=make)
    done = await outcome(parent_client)
    with pytest.raises(running.BuildOverError):
        await left_over[0]("checking")
    assert await how_it_goes(parent_client, done["id"]) == done


async def test_a_database_that_does_not_answer_at_the_end(
    parent_client: AsyncClient,
    stand_in: UseParts,
    clock: Clock,
    monkeypatch: pytest.MonkeyPatch,
    server_log: Callable[[], str],
) -> None:
    """The error stays in our log, without what was in it. The build is lost, not busy for ever."""

    async def broken(*_: object, **__: object) -> None:
        raise OperationalError("update builds", {}, Exception(asked["prompt"]))

    asked = wish(prompt="Purple hats fail")
    with monkeypatch.context() as patch:
        patch.setattr(running, "_end", broken)
        await parent_client.post("/api/builds", json=asked)
        await all_over()
    log = server_log()
    assert "Ending a build failed: OperationalError" in log
    assert "Purple" not in log
    assert (await how_it_goes(parent_client, asked["id"]))["step"] == "writing"
    clock.move(minutes=3)
    assert (await how_it_goes(parent_client, asked["id"]))["step"] == "failed"
