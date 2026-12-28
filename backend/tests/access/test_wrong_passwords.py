"""Wrong passwords: whom they pause, and what each person could try to get more of them (D-28).

A linked device has ten of its own for its family's email, and they pause only that device. All
other devices share ten for an email, and those pause it everywhere.
"""

import asyncio
from collections.abc import AsyncIterator, Awaitable, Callable, Iterator
from contextlib import contextmanager
from typing import Any
from uuid import uuid4

import pytest
from httpx import AsyncClient, Response
from sqlalchemy import delete, event, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app import clock as app_clock
from app.access.models import Device, SignInFailure
from app.db import engine
from tests.conftest import Clock, new_client
from tests.helpers import (
    PASSWORD,
    Family,
    Kid,
    enter,
    finish_first,
    hand_over,
    role,
    sign_in,
    sign_up,
    to_parent,
)

WRONG = "wrong-one!"
Guess = Callable[[AsyncClient, Family, str], Awaitable[Response]]


async def at_sign_in(client: AsyncClient, family: Family, password: str) -> Response:
    return await sign_in(client, family, password=password)


async def at_the_gate(client: AsyncClient, family: Family, password: str) -> Response:
    return await to_parent(client, password)


async def at_delete_account(client: AsyncClient, family: Family, password: str) -> Response:
    return await client.request("DELETE", "/api/account", json={"password": password})


async def guess(client: AsyncClient, family: Family, times: int, where: Guess = at_sign_in) -> None:
    """Wrong passwords, each of which was really tried."""
    for _ in range(times):
        assert (await where(client, family, WRONG)).status_code == 401


async def is_paused(client: AsyncClient, family: Family, where: Guess = at_sign_in) -> bool:
    """During a pause even the right password isn't tried."""
    reply = await where(client, family, family.password)
    assert reply.status_code in {200, 429}
    return reply.status_code == 429


@pytest.fixture
async def tablet(device_client: AsyncClient) -> AsyncClient:
    """The family's linked tablet, in the children's hands."""
    return device_client


@pytest.fixture
async def phone(tablet: AsyncClient, other_client: AsyncClient, parent: Family) -> AsyncClient:
    """The parent's phone, linked too."""
    await sign_in(other_client, parent)
    return other_client


@pytest.fixture
async def new_phone() -> AsyncIterator[AsyncClient]:
    """The parent's next phone, which isn't linked yet."""
    async with new_client() as client:
        yield client


@pytest.fixture
async def strangers_phone() -> AsyncIterator[AsyncClient]:
    """Not linked. All its owner knows is the parent's email."""
    async with new_client() as client:
        yield client


# The parent


@pytest.mark.parametrize("where", [at_sign_in, at_the_gate])
async def test_ten_on_a_linked_device_pause_only_that_device(
    tablet: AsyncClient, phone: AsyncClient, new_phone: AsyncClient, parent: Family, where: Guess
) -> None:
    await guess(tablet, parent, 10, where)
    assert await is_paused(tablet, parent, at_the_gate)
    assert await is_paused(tablet, parent, at_sign_in)
    assert not await is_paused(phone, parent, at_the_gate)
    assert not await is_paused(phone, parent, at_sign_in)
    assert not await is_paused(new_phone, parent)


@pytest.mark.parametrize("first_try", [0, 14 * 60 + 50], ids=["quickly", "slowly"])
async def test_a_linked_device_waits_15_minutes_from_the_last_try(
    tablet: AsyncClient, parent: Family, clock: Clock, first_try: int
) -> None:
    await guess(tablet, parent, 1, at_the_gate)
    clock.move(seconds=first_try)
    await guess(tablet, parent, 9, at_the_gate)
    clock.move(minutes=14, seconds=59)
    assert await is_paused(tablet, parent, at_the_gate)
    clock.move(seconds=1)
    assert not await is_paused(tablet, parent, at_the_gate)


async def test_every_place_that_asks_for_the_password_counts_together(
    phone: AsyncClient, parent: Family
) -> None:
    await guess(phone, parent, 4, at_sign_in)
    await guess(phone, parent, 3, at_the_gate)
    await guess(phone, parent, 3, at_delete_account)
    for where in (at_sign_in, at_the_gate, at_delete_account):
        assert await is_paused(phone, parent, where)


async def test_mistakes_on_a_linked_device_and_elsewhere_do_not_add_up(
    tablet: AsyncClient, phone: AsyncClient, new_phone: AsyncClient, parent: Family
) -> None:
    for device in (tablet, phone, new_phone):
        await guess(device, parent, 9)
    for device in (tablet, phone, new_phone):
        assert not await is_paused(device, parent)


async def test_a_right_password_clears_only_the_count_it_belongs_to(
    tablet: AsyncClient, phone: AsyncClient, strangers_phone: AsyncClient, parent: Family
) -> None:
    """Otherwise the parent coming home would hand everyone who's guessing ten more."""
    await guess(tablet, parent, 9, at_the_gate)
    await guess(strangers_phone, parent, 9)
    await guess(phone, parent, 9, at_the_gate)
    assert not await is_paused(phone, parent, at_the_gate)
    await guess(phone, parent, 9, at_the_gate)
    await guess(tablet, parent, 1, at_the_gate)
    assert await is_paused(tablet, parent, at_the_gate)
    assert not await is_paused(phone, parent, at_the_gate)
    await guess(strangers_phone, parent, 1)
    assert await is_paused(strangers_phone, parent)


async def test_another_familys_parent_can_still_sign_in_on_a_paused_device(
    tablet: AsyncClient, parent: Family, other_parent: Family
) -> None:
    await guess(tablet, parent, 10)
    assert not await is_paused(tablet, other_parent)


# A child, with the tablet


async def test_a_child_gets_no_new_tries_by_going_in_and_out(
    tablet: AsyncClient, parent: Family, kid: Kid
) -> None:
    await guess(tablet, parent, 5, at_the_gate)
    await enter(tablet, kid)
    await guess(tablet, parent, 5, at_the_gate)
    assert (await tablet.delete("/api/child-session")).status_code == 204
    assert await is_paused(tablet, parent, at_the_gate)
    await enter(tablet, kid)
    assert await is_paused(tablet, parent, at_sign_in)


async def test_signing_out_gives_no_new_tries(phone: AsyncClient, parent: Family) -> None:
    await guess(phone, parent, 10, at_delete_account)
    await hand_over(phone)
    assert await role(phone) == "device"
    assert await is_paused(phone, parent, at_sign_in)
    assert await is_paused(phone, parent, at_the_gate)


# A stranger, who knows the email


async def test_strangers_share_ten_tries(
    strangers_phone: AsyncClient, new_phone: AsyncClient, parent: Family
) -> None:
    """Throwing the cookies away, or taking a second phone, gives them nothing."""
    async with new_client() as strangers_laptop:
        await guess(strangers_phone, parent, 5)
        strangers_phone.cookies.clear()
        await guess(strangers_laptop, parent, 5)
        for device in (strangers_phone, strangers_laptop, new_phone):
            assert await is_paused(device, parent)


async def test_strangers_pause_the_linked_devices_too(
    tablet: AsyncClient, phone: AsyncClient, strangers_phone: AsyncClient, parent: Family
) -> None:
    """What the owner approved in D-28. If that changes, only this test and `_is_paused` do."""
    await guess(strangers_phone, parent, 10)
    assert await is_paused(tablet, parent, at_the_gate)
    assert await is_paused(phone, parent, at_sign_in)
    assert await is_paused(phone, parent, at_delete_account)


async def test_strangers_with_accounts_of_their_own_get_no_more_tries(
    parent: Family, other_parent: Family
) -> None:
    """Their devices are linked, but to another family. Each new one would be ten more tries."""
    async with new_client() as first, new_client() as second:
        for device in (first, second):
            await sign_in(device, other_parent)
            await guess(device, parent, 5)
        assert not await is_paused(first, other_parent)
        for device in (first, second):
            assert await is_paused(device, parent)


@contextmanager
def statements() -> Iterator[list[str]]:
    """What the database is asked, without the values."""
    asked: list[str] = []

    def note(connection: Any, cursor: Any, statement: str, *rest: Any) -> None:
        asked.append(statement)

    event.listen(engine.sync_engine, "before_cursor_execute", note)
    try:
        yield asked
    finally:
        event.remove(engine.sync_engine, "before_cursor_execute", note)


@pytest.mark.parametrize("has_own_account", [False, True])
async def test_the_reply_never_shows_whether_an_email_has_an_account(
    phone: AsyncClient,
    strangers_phone: AsyncClient,
    parent: Family,
    other_parent: Family,
    has_own_account: bool,
) -> None:
    """Not in its words, and not in the work behind it, which would show in the time it takes."""
    if has_own_account:
        await sign_in(strangers_phone, other_parent)
    seen = []
    for family in (parent, Family(id=uuid4(), email="no@one.com")):
        with statements() as asked:
            replies = [await sign_in(strangers_phone, family, password=WRONG) for _ in range(12)]
        seen.append(([(it.status_code, it.text, dict(it.headers)) for it in replies], asked))
    real, made_up = seen
    assert real == made_up
    assert [status for status, *_ in real[0]] == [401] * 10 + [429] * 2


async def test_a_pause_of_one_device_looks_like_any_other(
    tablet: AsyncClient, strangers_phone: AsyncClient, parent: Family
) -> None:
    replies = []
    for device in (tablet, strangers_phone):
        await guess(device, parent, 10)
        reply = await sign_in(device, parent)
        replies.append((reply.status_code, reply.text, dict(reply.headers)))
    assert replies[0] == replies[1]
    assert replies[0][:2] == (429, '{"detail":"Too many wrong tries. Wait 15 minutes."}')


# Someone with a stolen tablet


async def forget(tablet: AsyncClient) -> None:
    """Needs the parent area. Here the parent had left it open."""
    assert (await tablet.delete("/api/device")).status_code == 204


async def throw_the_cookies_away(tablet: AsyncClient) -> None:
    tablet.cookies.clear()


async def make_an_account(tablet: AsyncClient) -> None:
    assert (await sign_up(tablet, email=f"{uuid4()}@mail.com")).status_code == 201


@pytest.mark.parametrize("unlink", [forget, throw_the_cookies_away, make_an_account])
async def test_a_stolen_tablet_without_its_link_is_a_strangers_device(
    phone: AsyncClient,
    strangers_phone: AsyncClient,
    parent: Family,
    unlink: Callable[[AsyncClient], Awaitable[None]],
) -> None:
    """After its own ten it can use what's left of the strangers' ten, and then nothing helps.

    Without its cookie, nobody can tell it from the parent's new phone, which has to work.
    """
    stolen = phone
    await guess(stolen, parent, 10)
    await unlink(stolen)
    await guess(strangers_phone, parent, 4)
    await guess(stolen, parent, 6)
    assert await is_paused(stolen, parent)
    for again in (throw_the_cookies_away, make_an_account, forget):
        await again(stolen)
        assert await is_paused(stolen, parent)


async def test_a_copy_of_the_tablets_cookies_has_the_same_count(
    tablet: AsyncClient, new_phone: AsyncClient, parent: Family
) -> None:
    new_phone.cookies.update(dict(tablet.cookies))
    await guess(tablet, parent, 5)
    await guess(new_phone, parent, 5)
    assert await is_paused(tablet, parent)
    assert await is_paused(new_phone, parent)


async def test_many_guesses_at_once_on_a_linked_device_still_stop_at_10(
    tablet: AsyncClient, parent: Family
) -> None:
    replies = await asyncio.gather(
        *(where(tablet, parent, WRONG) for _ in range(7) for where in (at_sign_in, at_the_gate))
    )
    codes = [reply.status_code for reply in replies]
    assert (codes.count(401), codes.count(429)) == (10, 4)


async def test_a_device_whose_year_is_over_is_not_linked(
    tablet: AsyncClient, strangers_phone: AsyncClient, parent: Family, clock: Clock
) -> None:
    clock.move(days=366)
    await guess(strangers_phone, parent, 9)
    await guess(tablet, parent, 1)
    assert await is_paused(tablet, parent)


# What is stored, and for how long


async def stored(db: AsyncSession) -> list[tuple[str | None, bool]]:
    """Each wrong try: its email, and whether it belongs to a device."""
    rows = await db.execute(select(SignInFailure.email, SignInFailure.device_id))
    return sorted(((email, device is not None) for email, device in rows), key=str)


async def test_only_what_the_count_needs_is_stored(
    tablet: AsyncClient, strangers_phone: AsyncClient, parent: Family, db: AsyncSession
) -> None:
    """A device leads to its family already, so its wrong tries don't need the email."""
    await guess(tablet, parent, 1)
    await guess(strangers_phone, parent, 1)
    assert await stored(db) == [(parent.email, False), (None, True)]


@pytest.mark.parametrize("both", [False, True])
async def test_the_database_refuses_a_try_that_counts_for_nobody_or_twice(
    tablet: AsyncClient, parent: Family, db: AsyncSession, both: bool
) -> None:
    device = await db.scalar(select(Device.id))
    whose = {"email": parent.email, "device_id": device} if both else {}
    db.add(SignInFailure(happened_at=app_clock.now(), **whose))
    with pytest.raises(IntegrityError, match="email_or_device"):
        await db.flush()


async def test_old_mistakes_on_a_linked_device_are_not_kept(
    tablet: AsyncClient,
    strangers_phone: AsyncClient,
    parent: Family,
    clock: Clock,
    db: AsyncSession,
) -> None:
    await guess(tablet, parent, 1)
    clock.move(minutes=31)
    await sign_in(strangers_phone, parent)
    assert await stored(db) == []


async def test_tidying_up_does_not_end_a_linked_devices_pause_early(
    tablet: AsyncClient, strangers_phone: AsyncClient, parent: Family, clock: Clock
) -> None:
    await guess(tablet, parent, 1)
    clock.move(minutes=14)
    await guess(tablet, parent, 9)
    clock.move(minutes=14)
    await guess(strangers_phone, parent, 1)
    assert await is_paused(tablet, parent)


async def test_forgetting_a_device_takes_its_mistakes_along(
    phone: AsyncClient, strangers_phone: AsyncClient, parent: Family, db: AsyncSession
) -> None:
    await guess(phone, parent, 2)
    await guess(strangers_phone, parent, 1)
    await forget(phone)
    assert await stored(db) == [(parent.email, False)]


async def test_deleting_the_account_takes_every_mistake_along(
    tablet: AsyncClient,
    phone: AsyncClient,
    strangers_phone: AsyncClient,
    parent: Family,
    db: AsyncSession,
) -> None:
    """Also the strangers' ones, because those have the email."""
    for device in (tablet, phone, strangers_phone):
        await guess(device, parent, 2)
    assert (await at_delete_account(phone, parent, PASSWORD)).status_code == 204
    assert await stored(db) == []


# The next tests force something else to happen at the same moment.


async def test_a_wrong_password_while_another_tab_forgets_the_device(
    tablet: AsyncClient, parent: Family, db: AsyncSession
) -> None:
    await db.execute(delete(Device))
    reply = await finish_first(db, at_the_gate(tablet, parent, WRONG))
    assert (reply.status_code, reply.json()["detail"]) == (401, "Sign in first.")
    assert await stored(db) == []


async def test_signing_in_while_another_tab_forgets_the_device(
    tablet: AsyncClient, parent: Family, db: AsyncSession
) -> None:
    """By the time it's counted, the device isn't linked any more."""
    await db.execute(delete(Device))
    assert (await finish_first(db, at_sign_in(tablet, parent, WRONG))).status_code == 401
    assert await stored(db) == [(parent.email, False)]
