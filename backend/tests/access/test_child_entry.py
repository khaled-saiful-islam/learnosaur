import asyncio
import re
from collections.abc import Callable
from datetime import timedelta
from unittest.mock import ANY, AsyncMock, Mock
from uuid import UUID

import pytest
from httpx import AsyncClient
from sqlalchemy import delete, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app import clock
from app.access.models import Device, Session, SignInFailure
from app.access.service import check_password
from app.children.models import Child
from app.children.service import MAX_CHILDREN
from app.main import app
from tests.conftest import Clock
from tests.helpers import (
    PASSWORD,
    Family,
    Kid,
    add_child,
    enter,
    finish_first,
    hand_over,
    leave_page,
    new_kid,
    role,
    sign_in,
    to_parent,
)


async def test_nobody_learns_a_name_before_a_pin(parent_client: AsyncClient) -> None:
    """The owner signed out and still saw the children's names (D-31)."""
    kids = [await new_kid(parent_client, *it) for it in (("Aina", "1234"), ("Danish", "5678"))]
    await hand_over(parent_client)
    paths = [path for path in app.openapi()["paths"] if "{" not in path]
    assert "/api/me" in paths
    said = [await parent_client.get(path) for path in paths]
    said += [await enter(parent_client, kids[0], "0000")]
    everything = " ".join(it.text for it in said)
    assert [it.nickname for it in kids if it.nickname in everything or it.id in everything] == []


async def test_the_right_pin_opens_the_childs_area(device_client: AsyncClient, kid: Kid) -> None:
    entered = await enter(device_client, kid)
    assert entered.status_code == 200
    # With who it is, so the page needn't ask again. They could walk away meanwhile.
    card = {"id": kid.id, "nickname": "Aina", "avatar": "trike"}
    assert entered.json() == {"key": ANY, "child": card, "same_pin": []}
    home = (await device_client.get("/api/child/home")).json()
    assert home == {"nickname": "Aina", "avatar": "trike", "games": []}
    me = (await device_client.get("/api/me")).json()
    assert me == {"role": "child", "child": card}


async def test_a_pin_says_which_child_it_is(parent_client: AsyncClient) -> None:
    kids = [await new_kid(parent_client, *it) for it in (("Aina", "1234"), ("Danish", "5678"))]
    for kid in kids:
        assert (await enter(parent_client, kid)).status_code == 200
        assert (await parent_client.get("/api/child/home")).json()["nickname"] == kid.nickname


async def test_two_with_the_same_pin_say_who_they_are(parent_client: AsyncClient) -> None:
    twins = [await new_kid(parent_client, name, "1234") for name in ("Aina", "Danish")]
    await hand_over(parent_client)
    for twin in twins:
        which = await enter(parent_client, twin)
        assert which.status_code == 200
        cards = [{"id": it.id, "nickname": it.nickname, "avatar": "trike"} for it in twins]
        assert which.json() == {"key": None, "child": None, "same_pin": cards}
        assert "set-cookie" not in which.headers, "nobody is in yet"
        entry = {"pin": "1234", "child_id": twin.id}
        assert (await parent_client.post("/api/child-session", json=entry)).status_code == 200
        assert (await parent_client.get("/api/child/home")).json()["nickname"] == twin.nickname


async def test_saying_who_you_are_still_needs_the_pin(parent_client: AsyncClient) -> None:
    aina = await new_kid(parent_client, "Aina", "1234")
    danish = await new_kid(parent_client, "Danish", "5678")
    await hand_over(parent_client)
    entry = {"pin": aina.pin, "child_id": danish.id}
    assert (await parent_client.post("/api/child-session", json=entry)).status_code == 401
    assert await role(parent_client) == "device"


async def test_a_family_without_children_is_told_what_to_do(parent_client: AsyncClient) -> None:
    reply = await parent_client.post("/api/child-session", json={"pin": "1234"})
    assert (reply.status_code, reply.json()["detail"]) == (404, "Ask your parent to add you first.")


@pytest.mark.parametrize("pin", ["123", "12345", "12a4", "١٢٣٤", ""])
async def test_a_pin_that_is_not_4_digits_is_not_a_try(
    device_client: AsyncClient, kid: Kid, pin: str
) -> None:
    for _ in range(6):
        assert (await enter(device_client, kid, pin)).status_code == 422
    assert (await enter(device_client, kid)).status_code == 200


async def test_5_wrong_pins_pause_for_1_minute(
    device_client: AsyncClient, kid: Kid, clock: Clock
) -> None:
    for tries_left in (4, 3, 2, 1, 0):
        reply = await enter(device_client, kid, "0000")
        assert (reply.status_code, reply.json()["detail"]) == (401, "Not quite. Try again.")
        # The last one says how long the pause is, so the screen can count down straight away.
        assert reply.headers.get("Retry-After") == (None if tries_left else "60")
    clock.move(seconds=58.5)
    paused = await enter(device_client, kid)
    assert (paused.status_code, paused.headers["Retry-After"]) == (429, "2")
    clock.move(seconds=0.5)
    assert (await enter(device_client, kid)).status_code == 429
    clock.move(seconds=1)
    assert (await enter(device_client, kid)).status_code == 200


async def test_after_a_pause_there_are_5_new_tries(
    device_client: AsyncClient, kid: Kid, clock: Clock
) -> None:
    for _ in range(2):
        for _ in range(5):
            assert (await enter(device_client, kid, "0000")).status_code == 401
        assert (await enter(device_client, kid, "0000")).status_code == 429
        clock.move(minutes=1)


async def test_the_right_pin_clears_earlier_mistakes(device_client: AsyncClient, kid: Kid) -> None:
    for _ in range(2):
        for _ in range(4):
            await enter(device_client, kid, "0000")
        assert (await enter(device_client, kid)).status_code == 200


async def test_many_guesses_at_once_still_stop_at_5(device_client: AsyncClient, kid: Kid) -> None:
    replies = await asyncio.gather(*(enter(device_client, kid, "0000") for _ in range(9)))
    codes = [reply.status_code for reply in replies]
    assert (codes.count(401), codes.count(429)) == (5, 4)


async def test_a_wrong_pin_counts_for_the_whole_family(
    parent_client: AsyncClient, clock: Clock
) -> None:
    """Nobody said whose PIN it was meant to be."""
    kids = [await new_kid(parent_client, *it) for it in (("Aina", "1234"), ("Danish", "5678"))]
    for _ in range(5):
        await enter(parent_client, kids[0], "0000")
    for kid in kids:
        assert (await enter(parent_client, kid)).status_code == 429
    clock.move(minutes=1)
    for kid in kids:
        assert (await enter(parent_client, kid)).status_code == 200


async def test_your_own_pin_gives_no_new_tries_for_your_brothers(
    parent_client: AsyncClient,
) -> None:
    aina = await new_kid(parent_client, "Aina", "1234")
    danish = await new_kid(parent_client, "Danish", "5678")
    for _ in range(4):
        await enter(parent_client, danish, "0000")
    assert (await enter(parent_client, aina)).status_code == 200
    assert "Retry-After" in (await enter(parent_client, danish, "0000")).headers
    for kid in (aina, danish):
        assert (await enter(parent_client, kid)).status_code == 429


async def test_a_mistake_from_yesterday_no_longer_counts(
    parent_client: AsyncClient, clock: Clock
) -> None:
    """Danish hardly plays. Aina's one mistake a day made the whole family wait on the fifth."""
    aina = await new_kid(parent_client, "Aina", "1234")
    await new_kid(parent_client, "Danish", "5678")
    for _ in range(9):
        assert "Retry-After" not in (await enter(parent_client, aina, "0000")).headers
        assert (await enter(parent_client, aina)).status_code == 200
        clock.move(minutes=11)


async def test_checking_a_pin_takes_as_long_for_one_child_as_for_two(
    parent_client: AsyncClient, kid: Kid, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Or the wait would tell a stranger how many children there are (D-31)."""
    check = Mock(return_value=False)
    monkeypatch.setattr("app.access.pins.verify_secret", check)
    await enter(parent_client, kid)
    assert check.call_count == MAX_CHILDREN
    check.reset_mock()
    await new_kid(parent_client, "Danish", "5678")
    await enter(parent_client, kid)
    assert check.call_count == MAX_CHILDREN


async def test_a_new_pin_ends_the_wait_for_the_whole_family(parent_client: AsyncClient) -> None:
    aina = await new_kid(parent_client, "Aina", "1234")
    danish = await new_kid(parent_client, "Danish", "5678")
    for _ in range(5):
        await enter(parent_client, danish, "0000")
    await parent_client.put(f"/api/children/{danish.id}/pin", json={"pin": "9999"})
    assert (await enter(parent_client, danish, "9999")).status_code == 200
    assert (await enter(parent_client, aina)).status_code == 200


async def test_a_new_pin_clears_the_whole_familys_mistakes(parent_client: AsyncClient) -> None:
    """Or Aina's next mistake, days later, would be the fifth."""
    aina = await new_kid(parent_client, "Aina", "1234")
    danish = await new_kid(parent_client, "Danish", "5678")
    for _ in range(4):
        await enter(parent_client, danish, "0000")
    await parent_client.put(f"/api/children/{danish.id}/pin", json={"pin": "9999"})
    assert "Retry-After" not in (await enter(parent_client, aina, "0000")).headers


async def test_a_new_pin_works_at_once_and_the_old_one_stops(
    parent_client: AsyncClient, kid: Kid
) -> None:
    for _ in range(5):
        await enter(parent_client, kid, "0000")
    await parent_client.put(f"/api/children/{kid.id}/pin", json={"pin": "9999"})
    assert (await enter(parent_client, kid)).status_code == 401
    assert (await enter(parent_client, kid, "9999")).status_code == 200


async def test_a_new_pin_sends_out_whoever_is_inside(
    parent_client: AsyncClient, other_client: AsyncClient, parent: Family
) -> None:
    """A parent usually changes a PIN because someone else knows it."""
    aina = await new_kid(parent_client, "Aina", "1234")
    danish = await new_kid(parent_client, "Danish", "5678")
    await sign_in(other_client, parent)
    await enter(other_client, aina)

    await parent_client.put(f"/api/children/{danish.id}/pin", json={"pin": "9999"})
    assert await role(other_client) == "child"
    await parent_client.put(f"/api/children/{aina.id}/pin", json={"pin": "9999"})
    assert await role(other_client) == "device"
    assert await role(parent_client) == "parent"


async def test_adding_the_same_child_again_also_sends_them_out(
    parent_client: AsyncClient, other_client: AsyncClient, parent: Family, kid: Kid
) -> None:
    """The PIN may be a new one, so the same rule holds as for changing it."""
    await sign_in(other_client, parent)
    await enter(other_client, kid)
    await add_child(parent_client, id=str(kid.id), pin="9999")
    assert await role(other_client) == "device"


async def test_a_child_stays_in_for_12_hours(
    device_client: AsyncClient, kid: Kid, clock: Clock
) -> None:
    await enter(device_client, kid)
    clock.move(hours=11, minutes=59)
    assert await role(device_client) == "child"
    clock.move(minutes=1)
    assert await role(device_client) == "device"


async def test_leaving_goes_back_to_the_pin(child_client: AsyncClient) -> None:
    for _ in range(2):
        assert (await child_client.delete("/api/child-session")).status_code == 204
        assert await role(child_client) == "device"


async def test_entering_as_a_child_ends_the_parent_session(
    parent_client: AsyncClient, kid: Kid
) -> None:
    parents_cookies = dict(parent_client.cookies)
    await enter(parent_client, kid)
    parent_client.cookies.update(parents_cookies)
    assert (await parent_client.get("/api/children")).status_code == 403


async def test_handing_over_closes_the_parent_area_but_keeps_the_link(
    parent_client: AsyncClient, kid: Kid
) -> None:
    assert (await hand_over(parent_client)).status_code == 204
    assert await role(parent_client) == "device"


async def test_a_child_cannot_be_thrown_out_by_handing_over(child_client: AsyncClient) -> None:
    await hand_over(child_client)
    assert await role(child_client) == "child"


async def test_the_parent_area_needs_the_password(child_client: AsyncClient) -> None:
    wrong = await to_parent(child_client, "wrong-one!")
    assert (wrong.status_code, wrong.json()["detail"]) == (401, "That password isn't right.")
    assert await role(child_client) == "child"
    assert (await to_parent(child_client, PASSWORD)).status_code == 200
    assert await role(child_client) == "parent"


async def test_nothing_opens_if_the_parent_left_before_the_reply(child_client: AsyncClient) -> None:
    """The browser stores its half of the key by itself, even for a page nobody is looking at."""
    await to_parent(child_client, PASSWORD)
    leave_page(child_client)
    assert await role(child_client) == "device"
    assert (await child_client.get("/api/children")).status_code == 403


async def test_nothing_opens_if_they_left_before_the_pin_was_checked(
    device_client: AsyncClient, kid: Kid
) -> None:
    """Whoever comes next types a PIN too, instead of finding Aina's games open (ACC-10)."""
    await enter(device_client, kid)
    leave_page(device_client)
    assert await role(device_client) == "device"
    assert (await device_client.get("/api/child/home")).status_code == 403
    assert (await enter(device_client, kid)).status_code == 200
    assert await role(device_client) == "child"


async def test_a_child_can_enter_where_a_page_still_has_an_old_half(
    device_client: AsyncClient, kid: Kid
) -> None:
    assert device_client.cookies["learnosaur_page"]
    await enter(device_client, kid)
    assert await role(device_client) == "child"


async def test_two_devices_work_at_the_same_time(
    parent_client: AsyncClient, other_client: AsyncClient, parent: Family
) -> None:
    aina = await new_kid(parent_client, "Aina", "1234")
    danish = await new_kid(parent_client, "Danish", "5678")
    await sign_in(other_client, parent)
    await enter(parent_client, aina)
    await enter(other_client, danish)
    for client, name in ((parent_client, "Aina"), (other_client, "Danish")):
        assert (await client.get("/api/child/home")).json()["nickname"] == name


async def test_deleting_a_child_ends_their_session(
    parent_client: AsyncClient, other_client: AsyncClient, parent: Family, kid: Kid
) -> None:
    await sign_in(other_client, parent)
    await enter(other_client, kid)
    await parent_client.delete(f"/api/children/{kid.id}")
    assert await role(other_client) == "device"


# The next tests force something else to happen at the same moment.


async def test_entering_while_another_tab_signs_out(
    device_client: AsyncClient, kid: Kid, db: AsyncSession
) -> None:
    await db.execute(delete(Device))
    reply = await finish_first(db, enter(device_client, kid))
    assert (reply.status_code, reply.json()["detail"]) == (401, "Sign in first.")


async def test_entering_while_the_child_is_deleted(
    device_client: AsyncClient, kid: Kid, db: AsyncSession
) -> None:
    await db.execute(delete(Child))
    assert (await finish_first(db, enter(device_client, kid))).status_code == 404


async def test_changing_a_pin_while_someone_enters_with_the_old_one(
    parent_client: AsyncClient, parent: Family, kid: Kid, db: AsyncSession
) -> None:
    tomorrow = clock.now() + timedelta(days=1)
    await db.execute(select(Child).with_for_update())
    device = Device(parent_id=parent.id, token_hash="device", expires_at=tomorrow)
    db.add(device)
    await db.flush()
    child = {"role": "child", "child_id": UUID(kid.id)}
    db.add(Session(device_id=device.id, token_hash="session", expires_at=tomorrow, **child))
    await db.flush()
    change = parent_client.put(f"/api/children/{kid.id}/pin", json={"pin": "9999"})
    assert (await finish_first(db, change)).status_code == 204
    assert (await db.scalars(select(Session.role))).all() == ["parent"]


async def test_using_the_childs_area_while_the_child_is_deleted(
    child_client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The session was found, but the child has gone by the time we look for their name."""
    monkeypatch.setattr(AsyncSession, "get", AsyncMock(return_value=None))
    assert await role(child_client) == "device"
    assert (await child_client.get("/api/child/home")).status_code == 403


async def test_opening_the_parent_area_while_another_tab_signs_out(
    device_client: AsyncClient, db: AsyncSession
) -> None:
    await db.execute(delete(Device))
    assert (await finish_first(db, to_parent(device_client, PASSWORD))).status_code == 401


async def test_opening_the_parent_area_while_the_account_is_deleted(
    device_client: AsyncClient, parent: Family, db: AsyncSession
) -> None:
    await db.delete(await check_password(db, parent.email, PASSWORD))
    await db.flush()
    assert (await finish_first(db, to_parent(device_client, PASSWORD))).status_code == 401
    assert (await db.scalars(select(SignInFailure.email))).all() == []


async def test_the_database_refuses_a_child_session_without_a_child(
    child_client: AsyncClient, db: AsyncSession
) -> None:
    kids = (await db.scalars(text("select child_id from sessions"))).all()
    assert [isinstance(kid_id, UUID) for kid_id in kids] == [True]
    with pytest.raises(IntegrityError):
        await db.execute(text("update sessions set child_id = null"))


async def test_pins_are_not_logged(
    device_client: AsyncClient, kid: Kid, server_log: Callable[[], str]
) -> None:
    await enter(device_client, kid, "8264")
    await enter(device_client, kid, "82645")
    assert not re.search(r"(?<![\w-])8264", server_log())
