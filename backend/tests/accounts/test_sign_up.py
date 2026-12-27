import asyncio
from typing import Any
from unittest.mock import Mock

import pytest
from httpx import AsyncClient, Response
from sqlalchemy import event, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app import clock
from app.accounts.models import Parent
from app.accounts.passwords import hash_secret, verify_secret
from app.accounts.schemas import normalise_email
from app.config import settings
from app.db import engine

EMAIL = "mum@mail.com"
PASSWORD = "dino-eggs-42"


async def sign_up(client: AsyncClient, **changes: Any) -> Response:
    body = {"email": EMAIL, "password": PASSWORD, "consent": True, **changes}
    return await client.post("/api/auth/sign-up", json=body)


async def only_parent(db: AsyncSession) -> Parent:
    return (await db.scalars(select(Parent))).one()


async def count_parents(db: AsyncSession) -> int:
    return await db.scalar(select(func.count()).select_from(Parent)) or 0


@pytest.mark.parametrize(
    "typed",
    [
        " Mum@Mail.com ",
        "mum@mail.com\u200b",
        "\ufeffmum@mail.com",
        "\uff4dum@mail.com",
        "mum@mail.com\n",
    ],
    ids=["capitals and spaces", "invisible space", "invisible mark", "wide letter", "new line"],
)
def test_email_is_normalised(typed: str) -> None:
    assert normalise_email(typed) == "mum@mail.com"


async def test_sign_up_makes_an_account(client: AsyncClient, db: AsyncSession) -> None:
    response = await sign_up(client, email=" Mum@Mail.com ")
    assert response.status_code == 201
    parent = await only_parent(db)
    assert parent.email == "mum@mail.com"
    assert parent.consent_at is not None


async def test_the_time_of_consent_is_kept(client: AsyncClient, db: AsyncSession) -> None:
    before = clock.now()
    await sign_up(client)
    assert before <= (await only_parent(db)).consent_at <= clock.now()


@pytest.mark.parametrize("consent", [False, None, "yes", 1])
async def test_sign_up_needs_consent(client: AsyncClient, db: AsyncSession, consent: Any) -> None:
    assert (await sign_up(client, consent=consent)).status_code == 422
    assert await count_parents(db) == 0


@pytest.mark.parametrize("missing", ["email", "password", "consent"])
async def test_nothing_can_be_left_out(client: AsyncClient, missing: str) -> None:
    body = {"email": EMAIL, "password": PASSWORD, "consent": True}
    del body[missing]
    response = await client.post("/api/auth/sign-up", json=body)
    assert response.status_code == 422
    assert response.json()["fields"] == [missing]


@pytest.mark.parametrize(("length", "expected"), [(9, 422), (10, 201), (128, 201), (129, 422)])
async def test_password_needs_10_to_128_characters(
    client: AsyncClient, length: int, expected: int
) -> None:
    assert (await sign_up(client, password="x" * length)).status_code == expected


@pytest.mark.parametrize(
    "email",
    [
        "",
        "mum",
        "mum@mail",
        "a b@mail.com",
        "a@b@mail.com",
        "x" * 250 + "@a.com",
        "mum\u0000@mail.com",
        "İ" * 200 + "@mail.com",
        "mumé@mail.com",
    ],
)
async def test_email_must_look_like_one(client: AsyncClient, email: str) -> None:
    assert (await sign_up(client, email=email)).status_code == 422


async def test_a_huge_email_is_refused_without_any_work(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Tidying megabytes of text would freeze the server for everyone."""
    tidy = Mock(side_effect=normalise_email)
    monkeypatch.setattr("app.accounts.schemas.normalise_email", tidy)
    assert (await sign_up(client, email="\ufdfa" * 100_000)).status_code == 422
    tidy.assert_not_called()


async def test_broken_json_is_refused_politely(client: AsyncClient) -> None:
    response = await client.post(
        "/api/auth/sign-up", content="{oops", headers={"Content-Type": "application/json"}
    )
    assert response.status_code == 422
    assert response.json() == {"detail": "Check what you entered and try again.", "fields": []}


async def test_password_is_never_stored_readable(client: AsyncClient, db: AsyncSession) -> None:
    await sign_up(client)
    stored = (await only_parent(db)).password_hash
    assert PASSWORD not in stored
    assert stored.startswith("$argon2id$")


async def test_a_refused_password_is_not_sent_back(client: AsyncClient) -> None:
    response = await sign_up(client, password="short-one")
    assert "short-one" not in response.text
    assert response.json() == {
        "detail": "Check what you entered and try again.",
        "fields": ["password"],
    }


async def test_same_email_cannot_have_a_second_account(
    client: AsyncClient, db: AsyncSession
) -> None:
    first, second = await sign_up(client), await sign_up(client, email="MUM@mail.com")
    assert (first.status_code, second.status_code) == (201, 409)
    assert second.json()["detail"] == "This email already has an account. Sign in instead."
    assert await count_parents(db) == 1


async def test_a_taken_email_is_not_written_to_the_database_log(client: AsyncClient) -> None:
    """Postgres logs every failed query with its values, so a taken email must not be a failure."""
    failures: list[object] = []
    remember = failures.append
    event.listen(engine.sync_engine, "handle_error", remember)
    try:
        await sign_up(client)
        assert (await sign_up(client)).status_code == 409
    finally:
        event.remove(engine.sync_engine, "handle_error", remember)
    assert failures == []


async def test_signing_up_twice_at_the_same_moment_makes_one_account(
    client: AsyncClient, db: AsyncSession
) -> None:
    replies = await asyncio.gather(*(sign_up(client) for _ in range(4)))
    assert sorted(reply.status_code for reply in replies) == [201, 409, 409, 409]
    assert await count_parents(db) == 1


def test_secrets_are_checked_and_never_look_alike() -> None:
    first, second = hash_secret("1234"), hash_secret("1234")
    assert first != second
    assert verify_secret("1234", first)
    assert not verify_secret("1235", first)
    assert not verify_secret("1234", "not-a-hash")


def test_hashes_are_useless_without_the_servers_key(monkeypatch: pytest.MonkeyPatch) -> None:
    hashed = hash_secret("1234")
    monkeypatch.setattr(settings, "secret_key", "another-key-that-is-long-enough-to-use")
    assert not verify_secret("1234", hashed)


def test_accents_match_however_the_keyboard_sends_them() -> None:
    assert verify_secret("cafe\u0301-dino", hash_secret("caf\u00e9-dino"))


async def test_an_unexpected_failure_is_friendly_and_keeps_personal_data_out_of_the_log(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    async def broken(*_: object) -> None:
        raise RuntimeError(f"could not save {EMAIL} {PASSWORD}")

    monkeypatch.setattr("app.accounts.service.create_parent", broken)
    response = await sign_up(client)
    assert response.status_code == 500
    assert response.json() == {"detail": "Something went wrong on our side. Try again in a minute."}
    assert "POST /api/auth/sign-up failed: RuntimeError" in caplog.text
    assert "in broken" in caplog.text, "the log must say where it broke"
    assert EMAIL not in caplog.text
    assert PASSWORD not in caplog.text
