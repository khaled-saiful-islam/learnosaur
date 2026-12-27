"""Shared test setup. Every test starts with empty tables in a database of its own."""

from collections.abc import AsyncIterator

import pytest
from alembic import command
from alembic.config import Config
from httpx import ASGITransport, AsyncClient
from sqlalchemy import make_url, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db import Base, SessionFactory, engine
from app.main import app


@pytest.fixture(scope="session", autouse=True)
def migrated_database() -> None:
    name = make_url(settings.database_url).database
    if name != "learnosaur_test":
        pytest.exit(f"Tests would wipe the database '{name}'. Run them with `make test`.")
    config = Config("alembic.ini")
    command.downgrade(config, "base")
    command.upgrade(config, "head")


@pytest.fixture(autouse=True)
async def empty_tables(migrated_database: None) -> AsyncIterator[None]:
    yield
    names = ", ".join(f'"{table.name}"' for table in Base.metadata.sorted_tables)
    if names:
        async with engine.begin() as connection:
            await connection.execute(text(f"TRUNCATE {names} CASCADE"))


@pytest.fixture
async def client() -> AsyncIterator[AsyncClient]:
    async with AsyncClient(transport=ASGITransport(app), base_url="https://test") as client:
        yield client


@pytest.fixture
async def db() -> AsyncIterator[AsyncSession]:
    async with SessionFactory() as session:
        yield session
