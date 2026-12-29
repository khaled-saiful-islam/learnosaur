"""Shared test setup. Every test starts with empty tables in a database of its own."""

import logging
import re
from collections.abc import AsyncIterator, Callable, Iterator
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any, get_args

import pytest
from alembic import command
from alembic.config import Config
from httpx import ASGITransport, AsyncClient, Response
from sqlalchemy import make_url, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.accounts.service import create_parent
from app.config import settings
from app.db import Base, SessionFactory, engine
from app.main import app
from app.making.kinds import KINDS
from app.making.parts import GameType
from app.making.running import stop_all
from app.making.wiring import get_parts
from tests.helpers import (
    PASSWORD,
    Family,
    Kid,
    enter,
    hand_over,
    new_game,
    new_kid,
    share,
    sign_in,
)
from tests.making.builds import UseParts
from tests.making.stand_in import STAND_IN
from tests.syllabus.dinosaur import load_files, syllabus


@pytest.fixture(scope="session", autouse=True)
def migrated_database() -> None:
    name = make_url(settings.database_url).database or ""
    if not re.fullmatch(r"learnosaur_test(_gw\d+)?", name):
        pytest.exit(f"Tests would wipe the database '{name}'. Run them with `make test`.")
    config = Config("alembic.ini")
    command.downgrade(config, "base")
    command.upgrade(config, "head")


@pytest.fixture(autouse=True)
async def empty_tables(migrated_database: None) -> AsyncIterator[None]:
    yield
    await stop_all()  # A build that's still going would meet tables that are being emptied.
    names = ", ".join(f'"{table.name}"' for table in Base.metadata.sorted_tables)
    if names:
        async with engine.begin() as connection:
            await connection.execute(text(f"TRUNCATE {names} CASCADE"))


@pytest.fixture(autouse=True)
def every_kind_in_every_subject(monkeypatch: pytest.MonkeyPatch) -> None:
    """So no test depends on our table, which changes with every trial (D-30)."""
    for subject in KINDS:
        monkeypatch.setitem(KINDS, subject, get_args(GameType))


def new_client() -> AsyncClient:
    """A browser with our page open. It stores its half of a parent's or a child's key."""
    client = AsyncClient(transport=ASGITransport(app), base_url="https://test")

    async def store_pages_half(reply: Response) -> None:
        await reply.aread()
        said = reply.json() if reply.is_success and '"key"' in reply.text else {}
        if said.get("key"):
            client.cookies.set("learnosaur_page", said["key"], domain="test.local")

    client.event_hooks = {"response": [store_pages_half]}
    return client


@pytest.fixture
async def client() -> AsyncIterator[AsyncClient]:
    async with new_client() as client:
        yield client


@pytest.fixture
async def db() -> AsyncIterator[AsyncSession]:
    async with SessionFactory() as session:
        yield session


class Clock:
    """The app's clock, which tests can move forward."""

    def __init__(self) -> None:
        self.time = datetime.now(UTC)

    def now(self) -> datetime:
        return self.time

    def move(self, **amount: float) -> None:
        self.time += timedelta(**amount)


@pytest.fixture
def clock(monkeypatch: pytest.MonkeyPatch) -> Clock:
    fake = Clock()
    monkeypatch.setattr("app.clock.now", fake.now)
    return fake


@pytest.fixture
async def other_client() -> AsyncIterator[AsyncClient]:
    """A second device."""
    async with new_client() as client:
        yield client


async def make_family(email: str) -> Family:
    async with SessionFactory() as session:
        parent = await create_parent(session, email, PASSWORD)
        await session.commit()
        return Family(id=parent.id, email=parent.email)


@pytest.fixture
async def parent() -> Family:
    return await make_family("mum@mail.com")


@pytest.fixture
async def other_parent() -> Family:
    return await make_family("dad@mail.com")


@pytest.fixture
async def parent_client(client: AsyncClient, parent: Family) -> AsyncClient:
    """A device where the parent has just signed in."""
    await sign_in(client, parent)
    return client


@pytest.fixture
def server_log(
    caplog: pytest.LogCaptureFixture, capfd: pytest.CaptureFixture[str]
) -> Callable[[], str]:
    """Call it to get everything the server has logged or printed."""
    caplog.set_level(logging.DEBUG)

    def read() -> str:
        printed = capfd.readouterr()
        return f"{caplog.text}{printed.out}{printed.err}"

    return read


@pytest.fixture
async def kid(parent_client: AsyncClient) -> Kid:
    return await new_kid(parent_client)


@pytest.fixture
async def device_client(parent_client: AsyncClient, kid: Kid) -> AsyncClient:
    """A device the parent has handed over. Nobody has said who they are yet."""
    await hand_over(parent_client)
    return parent_client


@pytest.fixture
async def child_client(device_client: AsyncClient, kid: Kid) -> AsyncClient:
    """A device where the child has entered their PIN."""
    await enter(device_client, kid)
    return device_client


# For games, a parent and a child use the app at the same time, each on their own device.


@pytest.fixture
async def brother(parent_client: AsyncClient, kid: Kid) -> Kid:
    return await new_kid(parent_client, "Danish", "5678")


@pytest.fixture
async def kids_client(other_client: AsyncClient, parent: Family, kid: Kid) -> AsyncClient:
    """The child's own device, beside the parent's."""
    await sign_in(other_client, parent)
    await enter(other_client, kid)
    return other_client


@pytest.fixture
async def brothers_client(parent: Family, brother: Kid) -> AsyncIterator[AsyncClient]:
    async with new_client() as client:
        await sign_in(client, parent)
        await enter(client, brother)
        yield client


@pytest.fixture
async def strangers_client(other_parent: Family) -> AsyncIterator[AsyncClient]:
    """The parent of another family."""
    async with new_client() as client:
        await sign_in(client, other_parent)
        yield client


@pytest.fixture
async def game(parent: Family) -> str:
    """A game that isn't shared with anyone."""
    return await new_game(parent)


@pytest.fixture
async def shared_game(parent_client: AsyncClient, kid: Kid, game: str) -> str:
    await share(parent_client, game, kid)
    return game


@pytest.fixture
async def dinosaur_list(tmp_path: Path) -> None:
    """A small made-up list for Maths. Year 1 has two goals for games, and Year 3 has one."""
    await load_files(tmp_path, dino=syllabus())


@pytest.fixture
def stand_in() -> Iterator[UseParts]:
    """Games are made without AI. Call it to give the app another reader, maker or checker."""

    def use(**parts: Any) -> None:
        app.dependency_overrides[get_parts] = lambda: replace(STAND_IN, **parts)

    use()
    yield use
    app.dependency_overrides.pop(get_parts)
