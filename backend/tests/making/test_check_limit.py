"""Each check of a changed question can cost AI money, so an hour has only so many (COST-1)."""

import asyncio
from datetime import timedelta

import pytest
from httpx import AsyncClient

from app.making import limits
from app.making.parts import Changed
from tests.conftest import Clock
from tests.helpers import Family, Kid, new_game, sign_in
from tests.making import stand_in as actor
from tests.making.builds import UseParts
from tests.making.test_changing import SPRINT, change, change_from, items_of

TOO_MANY = "You've changed a lot of questions this hour, so this one isn't saved. Try again later."


@pytest.fixture
async def sprint(parent: Family) -> str:
    return await new_game(parent, SPRINT)


@pytest.fixture
def asked(stand_in: UseParts, monkeypatch: pytest.MonkeyPatch) -> list[Changed]:
    """What the checker was asked. Three an hour here, so the tests stay quick."""
    assert (60, timedelta(hours=1)) == (limits.CHECKS_AT_ONCE, limits.A_CHECK_COMES_BACK_AFTER)
    monkeypatch.setattr(limits, "CHECKS_AT_ONCE", 3)
    seen: list[Changed] = []

    async def check(changed: Changed) -> str | None:
        seen.append(changed)
        return await actor.check(changed)

    stand_in(check=check)
    return seen


async def test_each_check_comes_back_an_hour_later(
    parent_client: AsyncClient, parent: Family, asked: list[Changed], sprint: str, clock: Clock
) -> None:
    await sign_in(parent_client, parent)
    for number in range(3):
        assert (await change(parent_client, sprint, why=f"Reason {number}.")).status_code == 200
        clock.move(minutes=10)
    before = await items_of(parent_client, sprint)
    refused = await change(parent_client, sprint, why="One too many.")
    assert (refused.status_code, refused.json()) == (429, {"detail": TOO_MANY})
    assert refused.headers["Retry-After"] == str(30 * 60)
    assert await items_of(parent_client, sprint) == before
    assert len(asked) == 3

    clock.move(minutes=30)
    await sign_in(parent_client, parent)
    assert (await change(parent_client, sprint, why="Room for one.")).status_code == 200
    assert (await change(parent_client, sprint, why="Not for two.")).status_code == 429


async def test_what_the_ai_was_not_asked_does_not_count(
    parent_client: AsyncClient, kid: Kid, asked: list[Changed], sprint: str
) -> None:
    long_ago = {**(await items_of(parent_client, sprint))["i3"], "why": "Long ago."}
    for _ in range(5):
        assert (await change(parent_client, sprint)).status_code == 200  # Nothing changed.
        late = await change_from(parent_client, sprint, long_ago, why="Look again.")
        assert late.status_code == 409
        assert (await change(parent_client, sprint, why="")).status_code == 422
        assert (await change(parent_client, sprint, why="Aina's sum.")).status_code == 422
    assert asked == []
    for number in range(3):
        assert (await change(parent_client, sprint, why=f"Reason {number}.")).status_code == 200
    # Saving what's there already still works.
    assert (await change(parent_client, sprint)).status_code == 200
    assert len(asked) == 3


async def test_an_answer_that_is_not_saved_was_paid_for_too(
    parent_client: AsyncClient, asked: list[Changed], sprint: str
) -> None:
    for _ in range(3):
        assert (await change(parent_client, sprint, answer=0)).status_code == 422
    assert (await change(parent_client, sprint, answer=0)).status_code == 429
    assert len(asked) == 3


async def test_nothing_is_worked_out_for_the_voice_after_the_last_one(
    parent_client: AsyncClient, asked: list[Changed], sprint: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The limit is there for our own computer too."""
    for number in range(3):
        await change(parent_client, sprint, why=f"Reason {number}.")
    worked_out: list[object] = []
    monkeypatch.setattr("app.making.changing.said_of", worked_out.append)
    assert (await change(parent_client, sprint, ask="Which is 15?")).status_code == 429
    assert worked_out == []


async def test_many_at_the_same_moment(
    parent_client: AsyncClient, asked: list[Changed], sprint: str
) -> None:
    changes = (change(parent_client, sprint, f"i{n}", why="Look again.") for n in range(1, 9))
    replies = await asyncio.gather(*changes)
    assert sorted(it.status_code for it in replies) == [200] * 3 + [429] * 5
    assert len(asked) == 3


async def test_another_family_has_its_own(
    parent_client: AsyncClient,
    strangers_client: AsyncClient,
    other_parent: Family,
    asked: list[Changed],
    sprint: str,
) -> None:
    for number in range(4):
        await change(parent_client, sprint, why=f"Reason {number}.")
    theirs = await new_game(other_parent, SPRINT)
    assert (await change(strangers_client, theirs, why="Another reason.")).status_code == 200
