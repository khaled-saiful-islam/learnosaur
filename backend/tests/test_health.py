import asyncio
from collections.abc import AsyncIterator
from typing import Any
from unittest.mock import AsyncMock

import pytest
from alembic import command
from alembic.config import Config
from httpx import AsyncClient
from pydantic import ValidationError
from sqlalchemy import text
from sqlalchemy.exc import OperationalError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings
from app.db import get_db
from app.main import app

SECRET = "a-secret-key-that-is-long-enough-to-pass"
DATABASE = "postgresql+asyncpg://user:password@db/name"


async def test_health(client: AsyncClient) -> None:
    response = await client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


async def frozen(_: object) -> None:
    await asyncio.sleep(60)


@pytest.mark.parametrize(
    "problem",
    [
        OperationalError("select 1", {}, Exception("secret-host refused")),
        ConnectionRefusedError("secret-host refused"),
        frozen,
    ],
    ids=["query fails", "can't connect", "never answers"],
)
async def test_health_says_so_when_the_database_is_down(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch, problem: Any
) -> None:
    monkeypatch.setattr("app.main.DATABASE_REPLY_SECONDS", 0.05)

    class BrokenSession:
        execute = AsyncMock(side_effect=problem)

    async def broken_db() -> AsyncIterator[BrokenSession]:
        yield BrokenSession()

    app.dependency_overrides[get_db] = broken_db
    try:
        response = await client.get("/api/health")
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 503
    assert response.json() == {"status": "error", "database": "unreachable"}


async def test_tests_use_their_own_database(db: AsyncSession) -> None:
    name = await db.scalar(text("select current_database()"))
    assert str(name).startswith("learnosaur_test")


def test_migrations_match_the_models() -> None:
    command.check(Config("alembic.ini"))


@pytest.mark.parametrize("missing", ["ENVIRONMENT", "SECRET_KEY", "DATABASE_URL"])
def test_server_refuses_to_start_without_a_setting(
    monkeypatch: pytest.MonkeyPatch, missing: str
) -> None:
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("SECRET_KEY", SECRET)
    monkeypatch.setenv("DATABASE_URL", DATABASE)
    monkeypatch.delenv(missing)
    with pytest.raises(ValidationError, match=missing.lower()):
        Settings()


@pytest.mark.parametrize("key", [SECRET, "short-secret"])
def test_a_failed_start_never_prints_the_secret_key(
    monkeypatch: pytest.MonkeyPatch, key: str
) -> None:
    monkeypatch.setenv("SECRET_KEY", key)
    monkeypatch.setenv("DATABASE_URL", DATABASE)
    monkeypatch.delenv("ENVIRONMENT")
    with pytest.raises(ValidationError) as error:
        Settings()
    assert key[-8:] not in str(error.value)
    assert "password" not in str(error.value)


def test_cookies_are_secure_unless_someone_turns_it_off(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("COOKIE_SECURE", raising=False)
    assert Settings().cookie_secure is True


@pytest.mark.parametrize(
    ("name", "value"),
    [
        ("SECRET_KEY", "only-for-development-change-me-before-launch"),
        ("SECRET_KEY", "too-short"),
        ("COOKIE_SECURE", "false"),
    ],
)
def test_production_refuses_unsafe_settings(
    monkeypatch: pytest.MonkeyPatch, name: str, value: str
) -> None:
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("DATABASE_URL", DATABASE)
    monkeypatch.setenv("SECRET_KEY", SECRET)
    monkeypatch.setenv("COOKIE_SECURE", "true")
    assert Settings().environment == "production"
    monkeypatch.setenv(name, value)
    with pytest.raises(ValidationError):
        Settings()
