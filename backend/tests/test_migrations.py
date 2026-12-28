"""Migrations on a database that families already use."""

import asyncio
from collections.abc import AsyncIterator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from httpx import AsyncClient
from sqlalchemy import text

from app.db import engine
from tests.helpers import Kid, my_games, play, share
from tests.syllabus.dinosaur import load_files, syllabus

BEFORE_GAMES = "0004"
BEFORE_SYLLABUS = "0005"
GAME_TABLES = {"games", "shares", "rounds"}
SYLLABUS_TABLES = {"syllabus_editions", "objectives"}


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


async def test_the_migrations_make_the_tables_the_code_expects() -> None:
    """Fails with the difference if someone changes a model and forgets its migration."""
    await asyncio.to_thread(command.check, Config("alembic.ini"))
