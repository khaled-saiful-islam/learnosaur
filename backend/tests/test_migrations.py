"""Migrations on a database that families already use."""

import asyncio
from collections.abc import AsyncIterator
from pathlib import Path
from typing import Any
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from httpx import AsyncClient
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import engine
from app.games.models import Game
from app.games.samples import SAMPLES
from tests.bank.games import bank_id, load_bank, quick, take
from tests.helpers import (
    Family,
    Kid,
    finish,
    my_games,
    new_game,
    play,
    share,
    sign_in,
    start,
    to_parent,
    tries_for,
)
from tests.making.builds import UseParts, made_game
from tests.syllabus.dinosaur import load_files, syllabus

BEFORE_GAMES = "0004"
BEFORE_SYLLABUS = "0005"
BEFORE_MAKING = "0006"
BEFORE_DEVICE_PAUSES = "0007"
BEFORE_BANK = "0008"
GAME_TABLES = {"games", "shares", "rounds"}
SYLLABUS_TABLES = {"syllabus_editions", "objectives"}
MAKING_TABLES = {"builds", "game_goals", "goal_plays"}
BANK_TABLES = {"bank_games", "bank_game_goals"}
# The older app refuses a game with any other field in a question.
ALWAYS = {"id", "why", "say"}
OLDER_FIELDS = {
    "sort": ALWAYS | {"text", "group"},
    "match": ALWAYS | {"left", "right"},
    "order": ALWAYS | {"ask", "cards"},
    "spot": ALWAYS | {"ask", "lines", "wrong", "fix"},
    "quick": ALWAYS | {"ask", "choices", "answer"},
}


async def migrate(to: str) -> None:
    config = Config("alembic.ini")
    step = command.upgrade if to == "head" else command.downgrade
    await asyncio.to_thread(step, config, to)
    # Open connections still remember the tables as they were.
    await engine.dispose()


async def tables() -> set[str]:
    async with engine.connect() as connection:
        names = text("select tablename from pg_tables where schemaname = 'public'")
        return set((await connection.scalars(names)).all())


@pytest.fixture
async def back_to_newest() -> AsyncIterator[None]:
    yield
    await migrate("head")


async def test_games_can_be_added_to_and_removed_from_a_used_database(
    back_to_newest: None,
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    kid: Kid,
    shared_game: str,
) -> None:
    await play(kids_client, shared_game)
    family = (await parent_client.get("/api/children")).json()

    await migrate(BEFORE_GAMES)
    assert not GAME_TABLES & await tables()
    assert (await parent_client.get("/api/children")).json() == family

    await migrate("head")
    assert await tables() >= GAME_TABLES
    assert (await parent_client.get("/api/children")).json() == family
    assert (await kids_client.get("/api/me")).json()["child"]["id"] == kid.id
    assert await my_games(kids_client) == []
    assert (await parent_client.get("/api/games")).json() == []
    assert (await share(parent_client, shared_game, kid)).status_code == 404


async def test_the_syllabus_can_be_added_to_and_removed_from_a_used_database(
    back_to_newest: None,
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    shared_game: str,
    tmp_path: Path,
) -> None:
    await play(kids_client, shared_game)
    await load_files(tmp_path, dino=syllabus())
    where = "/api/syllabus/maths?year=1"
    learns = (await parent_client.get(where)).json()
    family = (await parent_client.get("/api/children")).json()
    games = (await parent_client.get("/api/games")).json()
    played = await my_games(kids_client)

    async def nothing_else_changed() -> bool:
        return (
            (await parent_client.get("/api/children")).json() == family
            and (await parent_client.get("/api/games")).json() == games
            and await my_games(kids_client) == played
        )

    await migrate(BEFORE_SYLLABUS)
    assert not SYLLABUS_TABLES & await tables()
    assert await tables() >= GAME_TABLES
    assert await nothing_else_changed()

    await migrate("head")
    assert await tables() >= SYLLABUS_TABLES
    assert await nothing_else_changed()
    assert (await parent_client.get(where)).status_code == 404
    await load_files(tmp_path)
    assert (await parent_client.get(where)).json() == learns


async def test_making_games_can_be_added_to_and_removed_from_a_used_database(
    back_to_newest: None,
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    kid: Kid,
    shared_game: str,
    dinosaur_list: None,
    stand_in: UseParts,
) -> None:
    """A family that played before Phase 4 goes on, and can make games."""
    round_id = str(uuid4())
    await play(kids_client, shared_game, wrong=1)
    await start(kids_client, shared_game, round_id)
    await made_game(parent_client)
    games = (await parent_client.get("/api/games")).json()
    played = await my_games(kids_client)

    await migrate(BEFORE_MAKING)
    assert not MAKING_TABLES & await tables()
    assert (await parent_client.get("/api/games")).json() == games
    # The older app has no goals to keep.
    async with engine.connect() as connection:
        rounds = (await connection.execute(text("select * from rounds"))).mappings().all()
    assert len(rounds) == 2
    assert all("goals" not in it for it in rounds)

    await migrate("head")
    assert await tables() >= MAKING_TABLES
    assert (await parent_client.get("/api/games")).json() == games
    assert await my_games(kids_client) == played
    opened = (await parent_client.get(f"/api/games/{shared_game}")).json()
    assert (opened["prompt"], opened["goals"]) == (None, [])
    reply = await finish(kids_client, round_id, tries_for("Rounding nests"))
    assert reply.json() == {"stars": 3, "best_stars": 3}
    await share(parent_client, await made_game(parent_client), kid)
    assert len(await my_games(kids_client)) == 2


async def stored_games() -> dict[str, dict[str, Any]]:
    """As the database has them, because today's code would read what the older app can't."""
    async with engine.connect() as connection:
        rows = await connection.execute(text("select title, content from games"))
        return {row.title: row.content for row in rows}


async def test_the_older_app_can_open_every_game(
    back_to_newest: None, parent: Family, parent_client: AsyncClient, db: AsyncSession
) -> None:
    """Going back must not cost a family their games. It has no goals and no tables."""
    for it in SAMPLES:
        await new_game(parent, it.title)
    twins = (await db.scalars(select(Game).where(Game.title == "Times table twins"))).one()
    pairs = twins.content["pairs"]
    # 6 pairs on the first table, 7 on the second and 5 on the third
    tables = [1, 2, 3] * 4 + [1, 2, 2, 2, 1, 3]
    laid = [it if n == 1 else {**it, "table": n} for it, n in zip(pairs, tables, strict=True)]
    # What's equal on two tables is right for us, and wrong for the older app.
    laid = [{**laid[0], "right": laid[1]["right"]}, *laid[1:]]
    twins.content = {**twins.content, "pairs": laid}
    await db.commit()
    before = await stored_games()
    assert any("goal" in it for it in before["Meadow sprint"]["items"])

    await migrate(BEFORE_MAKING)
    after = await stored_games()
    assert after.keys() == before.keys()
    for title, content in after.items():
        name = "pairs" if content["type"] == "match" else "items"
        assert all(it.keys() <= OLDER_FIELDS[content["type"]] for it in content[name]), title
        if title != "Times table twins":
            without_goals = [
                {field: value for field, value in it.items() if field != "goal"}
                for it in before[title][name]
            ]
            assert content == {**before[title], name: without_goals}
    # Two pairs from different tables may both be right, so only the fullest table is left.
    left = after["Times table twins"]["pairs"]
    assert [it["id"] for it in left] == ["i2", "i5", "i8", "i11", "i14", "i15", "i16"]
    assert len({it["right"] for it in left}) == 7

    await migrate("head")
    games = (await parent_client.get("/api/games")).json()
    assert len(games) == len(SAMPLES)
    for game in games:
        assert (await parent_client.get(f"/api/games/{game['id']}")).status_code == 200


async def test_wrong_passwords_still_count_after_each_change(
    back_to_newest: None,
    parent: Family,
    device_client: AsyncClient,
    other_client: AsyncClient,
) -> None:
    """Neither way may give someone who's guessing a new start, or stop at a try it can't store."""

    async def wrong(times: int) -> None:
        for _ in range(times):
            assert (await to_parent(device_client, "wrong!")).status_code == 401
            assert (await sign_in(other_client, parent, password="wrong!")).status_code == 401

    await wrong(5)
    await migrate(BEFORE_DEVICE_PAUSES)
    # The older app has one count for each email, whatever the device.
    async with engine.connect() as connection:
        rows = (await connection.execute(text("select * from sign_in_failures"))).mappings().all()
    assert [it["email"] for it in rows] == [parent.email] * 10
    assert all(set(it) == {"id", "email", "happened_at"} for it in rows)

    await migrate("head")
    assert (await sign_in(other_client, parent)).status_code == 429
    async with engine.begin() as connection:
        await connection.execute(text("delete from sign_in_failures where device_id is null"))
    await wrong(9)
    assert (await to_parent(device_client, parent.password)).status_code == 200


async def test_the_bank_can_be_added_to_and_removed_from_a_used_database(
    back_to_newest: None,
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    kid: Kid,
    shared_game: str,
    dinosaur_list: None,
    tmp_path: Path,
) -> None:
    """What a family took from the bank is theirs, also in the older app."""
    folder = tmp_path / "bank"
    await load_bank(folder, {"stomps": quick("Stomps")})
    stomps = await bank_id("stomps")
    copy = (await take(parent_client, stomps, kid.id)).json()["id"]
    await play(kids_client, copy)
    await play(kids_client, shared_game)

    async def every_row() -> list[dict[str, Any]]:
        """Of the tables that families' games are in, without the link to the bank"""
        async with engine.connect() as connection:
            return [
                {name: it for name, it in row.items() if name != "bank_game_id"}
                for table in sorted(GAME_TABLES | {"game_goals", "goal_plays"})
                for row in (await connection.execute(text(f"select * from {table}"))).mappings()  # noqa: S608
            ]

    before = await every_row()
    played = await my_games(kids_client)

    await migrate(BEFORE_BANK)
    assert not BANK_TABLES & await tables()
    async with engine.connect() as connection:
        columns = text(
            "select column_name from information_schema.columns where table_name='games'"
        )
        assert "bank_game_id" not in (await connection.scalars(columns)).all()
    assert await every_row() == before

    await migrate("head")
    assert await tables() >= BANK_TABLES
    assert await every_row() == before
    assert await my_games(kids_client) == played
    assert (await parent_client.get("/api/bank")).json()["total"] == 0
    await load_bank(folder, {"stomps": quick("Stomps")})
    assert (await take(parent_client, await bank_id("stomps"), kid.id)).status_code == 201


async def test_the_migrations_make_the_tables_the_code_expects() -> None:
    """Fails with the difference if someone changes a model and forgets its migration."""
    await asyncio.to_thread(command.check, Config("alembic.ini"))
