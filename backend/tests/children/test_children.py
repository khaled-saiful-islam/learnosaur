import asyncio
import re
from collections.abc import Callable
from pathlib import Path
from typing import Any
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest
from httpx import AsyncClient, Response
from sqlalchemy import delete, func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.access.models import SignInFailure
from app.access.service import Actor, check_password
from app.accounts.models import Parent
from app.accounts.service import delete_account as delete_family
from app.children.models import Child
from app.children.schemas import NewChild
from app.children.service import FamilyGoneError
from app.children.service import add_child as add_child_to_family
from app.db import Base, SessionFactory
from tests.bank.games import bank_id, load_bank, quick, take
from tests.helpers import (
    PASSWORD,
    Family,
    Kid,
    add_child,
    finish,
    finish_first,
    play,
    role,
    share,
    sign_in,
    sign_up,
    start,
)
from tests.making.builds import UseParts, made_game

LONGEST = "Muhammad Danish Hakimi bin Azl"
# The same for every family, with nothing about any of them. Every other table must be emptied.
FOR_EVERYONE = {"syllabus_editions", "objectives", "bank_games", "bank_game_goals"}


async def count_children(db: AsyncSession) -> int:
    return await db.scalar(select(func.count()).select_from(Child)) or 0


async def test_adding_a_child(parent_client: AsyncClient) -> None:
    reply = await add_child(parent_client, nickname="Aina", year=3, avatar="trike")
    assert reply.status_code == 201
    child = reply.json()
    assert child.pop("id")
    assert child == {
        "nickname": "Aina",
        "year": 3,
        "curriculum": "cambridge-primary",
        "avatar": "trike",
    }
    assert (await parent_client.get("/api/children")).json() == [reply.json()]


async def test_children_are_listed_in_the_order_they_were_added(parent_client: AsyncClient) -> None:
    for name in ("Zara", "Adam"):
        await add_child(parent_client, nickname=name)
    names = [child["nickname"] for child in (await parent_client.get("/api/children")).json()]
    assert names == ["Zara", "Adam"]


async def test_two_children_is_the_limit(parent_client: AsyncClient) -> None:
    replies = [await add_child(parent_client) for _ in range(3)]
    assert [reply.status_code for reply in replies] == [201, 201, 409]
    assert replies[2].json()["detail"] == "You can add up to 2 children."


async def test_adding_at_the_same_moment_still_stops_at_two(
    parent_client: AsyncClient, db: AsyncSession
) -> None:
    replies = await asyncio.gather(*(add_child(parent_client) for _ in range(5)))
    assert sorted(reply.status_code for reply in replies) == [201, 201, 409, 409, 409]
    assert await count_children(db) == 2


async def test_the_last_place_cannot_be_taken_twice(
    parent_client: AsyncClient, parent: Family, db: AsyncSession
) -> None:
    for _ in range(2):
        await db.execute(
            select(Parent).where(Parent.id == parent.id).with_for_update(key_share=True)
        )
        db.add(
            Child(
                parent_id=parent.id,
                nickname="Aina",
                year=3,
                curriculum="cambridge-primary",
                avatar="trike",
                pin_hash="x",
            )
        )
    await db.flush()
    assert (await finish_first(db, add_child(parent_client))).status_code == 409


async def test_saving_again_after_a_lost_reply_does_not_add_a_second_child(
    parent_client: AsyncClient,
) -> None:
    """The screen gives each new child an ID, so the server knows it's the same one."""
    same = {"id": str(uuid4())}
    await add_child(parent_client, **same)
    again = await add_child(parent_client, **same, nickname="Zara", year=2, pin="9999")
    assert (again.status_code, again.json()["id"]) == (201, same["id"])
    children = (await parent_client.get("/api/children")).json()
    assert [(child["nickname"], child["year"]) for child in children] == [("Zara", 2)]
    assert (await parent_client.post("/api/child-session", json={"pin": "9999"})).status_code == 200


async def test_another_familys_child_cannot_be_replaced(
    parent_client: AsyncClient, other_client: AsyncClient, other_parent: Family
) -> None:
    theirs = (await add_child(parent_client)).json()
    await sign_in(other_client, other_parent)
    ours = await add_child(other_client, id=theirs["id"], nickname="Zara")
    assert ours.status_code == 201
    assert ours.json()["id"] != theirs["id"]
    assert (await parent_client.get("/api/children")).json() == [theirs]


async def test_a_place_is_free_again_after_deleting(parent_client: AsyncClient) -> None:
    first = (await add_child(parent_client)).json()
    await add_child(parent_client)
    assert (await parent_client.delete(f"/api/children/{first['id']}")).status_code == 204
    assert (await add_child(parent_client)).status_code == 201


@pytest.mark.parametrize("year", [0, 7, 2.5, "three", None, True])
async def test_year_must_be_1_to_6(parent_client: AsyncClient, year: Any) -> None:
    assert (await add_child(parent_client, year=year)).status_code == 422


@pytest.mark.parametrize("pin", ["123", "12345", "12a4", "١٢٣٤", " 123", "1234\n", "", 1234, None])
async def test_pin_must_be_4_digits_0_to_9(parent_client: AsyncClient, pin: Any) -> None:
    assert (await add_child(parent_client, pin=pin)).status_code == 422


@pytest.mark.parametrize("name", [LONGEST, "小明🦖", "عائشة", "Zoë", "O'Neil", "A"])
async def test_nicknames_work_in_any_language(parent_client: AsyncClient, name: str) -> None:
    reply = await add_child(parent_client, nickname=f"  {name} ")
    assert reply.status_code == 201
    assert reply.json()["nickname"] == name


@pytest.mark.parametrize(
    "name",
    [
        "",
        "   ",
        LONGEST + "z",
        "a\nb",
        "a\u0000b",
        "\u200b",
        "\u200d",
        "\u0301",
        "\u202eanA",
        "\u3164",
        "\u2800",
        "\u115f",
    ],
)
async def test_nicknames_that_would_not_show_properly_are_refused(
    parent_client: AsyncClient, name: str
) -> None:
    assert (await add_child(parent_client, nickname=name)).status_code == 422


@pytest.mark.parametrize("field", ["avatar", "curriculum"])
async def test_only_offered_choices_are_accepted(parent_client: AsyncClient, field: str) -> None:
    assert (await add_child(parent_client, **{field: "something-else"})).status_code == 422


@pytest.mark.parametrize("extra", ["surname", "birthday", "school", "photo"])
async def test_nothing_else_about_a_child_is_accepted(
    parent_client: AsyncClient, extra: str
) -> None:
    assert (await add_child(parent_client, **{extra: "x"})).status_code == 422


async def test_only_agreed_facts_about_a_child_are_stored() -> None:
    """SAFE-1. Adding a column here means collecting something new, so ask the owner first."""
    agreed = {"nickname", "year", "curriculum", "avatar"}
    for_the_pin = {"pin_hash", "wrong_pins", "pin_paused_until"}
    for_the_database = {"id", "parent_id", "created_at"}
    assert set(Child.__table__.columns.keys()) == agreed | for_the_pin | for_the_database


async def test_the_pin_is_never_shown_or_stored_readable(
    parent_client: AsyncClient, db: AsyncSession
) -> None:
    reply = await add_child(parent_client, pin="8264")
    assert "pin" not in reply.text
    row = (await db.execute(text("select * from children"))).one()
    assert "8264" not in str(row.pin_hash)
    assert row.pin_hash.startswith("$argon2id$")


async def change(client: AsyncClient, child_id: str, **changes: Any) -> Response:
    return await client.patch(f"/api/children/{child_id}", json=changes)


async def test_changing_a_child(parent_client: AsyncClient) -> None:
    child = (await add_child(parent_client, year=3)).json()
    reply = await change(parent_client, child["id"], year=4)
    assert reply.json() == {**child, "year": 4}
    reply = await change(parent_client, child["id"], nickname="Aini", avatar="rex")
    assert reply.json() == {**child, "year": 4, "nickname": "Aini", "avatar": "rex"}
    # Saving without changing anything
    assert (await change(parent_client, child["id"])).json() == reply.json()


@pytest.mark.parametrize("changes", [{"year": 7}, {"nickname": None}, {"pin": "1234"}, {"id": "x"}])
async def test_changes_follow_the_same_rules(
    parent_client: AsyncClient, changes: dict[str, Any]
) -> None:
    child = (await add_child(parent_client)).json()
    assert (await change(parent_client, child["id"], **changes)).status_code == 422


async def test_a_new_pin_replaces_the_old_one_and_ends_a_pause(
    parent_client: AsyncClient, db: AsyncSession
) -> None:
    child = (await add_child(parent_client)).json()
    await db.execute(text("update children set wrong_pins = 4, pin_paused_until = now()"))
    before = await db.scalar(text("select pin_hash from children"))
    await db.commit()
    reply = await parent_client.put(f"/api/children/{child['id']}/pin", json={"pin": "9999"})
    assert reply.status_code == 204
    row = (await db.execute(text("select * from children"))).one()
    assert row.pin_hash != before
    assert (row.wrong_pins, row.pin_paused_until) == (0, None)


@pytest.mark.parametrize(
    ("method", "path", "body"),
    [("PATCH", "", {"year": 4}), ("DELETE", "", None), ("PUT", "/pin", {"pin": "0000"})],
)
async def test_another_familys_child_looks_missing(
    parent_client: AsyncClient,
    other_client: AsyncClient,
    other_parent: Family,
    method: str,
    path: str,
    body: Any,
) -> None:
    await sign_in(other_client, other_parent)
    theirs = (await add_child(other_client)).json()
    for child_id in (theirs["id"], uuid4()):
        reply = await parent_client.request(method, f"/api/children/{child_id}{path}", json=body)
        assert reply.status_code == 404
        assert reply.json() == {"detail": "We can't find that child."}
    assert (await other_client.get("/api/children")).json() == [theirs]


@pytest.mark.parametrize(
    ("method", "path", "body"),
    [("PATCH", "", {"year": 4}), ("DELETE", "", None), ("PUT", "/pin", {"pin": "0000"})],
)
async def test_a_child_deleted_in_another_tab_at_the_same_moment(
    parent_client: AsyncClient, db: AsyncSession, method: str, path: str, body: Any
) -> None:
    child = (await add_child(parent_client)).json()
    await db.execute(delete(Child))
    request = parent_client.request(method, f"/api/children/{child['id']}{path}", json=body)
    assert (await finish_first(db, request)).status_code == 404


async def test_nothing_about_a_child_is_logged(
    parent_client: AsyncClient, server_log: Callable[[], str]
) -> None:
    child = (await add_child(parent_client, nickname="Zulaikha", pin="8264")).json()
    await add_child(parent_client, nickname="Zulaikha", pin="8264", year=9)
    await change(parent_client, child["id"], nickname="Zulaikha")
    await parent_client.put(f"/api/children/{child['id']}/pin", json={"pin": "8264"})
    logged = server_log()
    assert "Zulaikha" not in logged
    # Not part of a longer number or an id.
    assert not re.search(r"(?<![\w-])8264(?![\w-])", logged)


async def delete_account(client: AsyncClient, password: str) -> Response:
    return await client.request("DELETE", "/api/account", json={"password": password})


async def count_rows(db: AsyncSession) -> dict[str, int]:
    tables = Base.metadata.sorted_tables
    return {it.name: await db.scalar(select(func.count()).select_from(it)) or 0 for it in tables}


async def test_deleting_the_account_removes_everything(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    kid: Kid,
    shared_game: str,
    db: AsyncSession,
    dinosaur_list: None,
    tmp_path: Path,
    stand_in: UseParts,
) -> None:
    await play(kids_client, shared_game)
    await load_bank(tmp_path / "bank", {"stomps": quick("Stomps")})
    assert (await take(parent_client, await bank_id("stomps"), kid.id)).status_code == 201
    made = await made_game(parent_client)
    await share(parent_client, made, kid)
    # Only a game with goals leaves something for the progress.
    round_id = str(uuid4())
    items = (await start(kids_client, made, round_id)).json()["content"]["items"]
    finished = await finish(kids_client, round_id, {it["id"]: 1 for it in items})
    assert finished.status_code == 200
    assert (await delete_account(parent_client, "wrong-one!")).status_code == 401
    before = await count_rows(db)
    assert all(before.values()), f"Add a row to each table first, or this proves nothing: {before}"
    assert (await delete_account(parent_client, PASSWORD)).status_code == 204
    assert await role(parent_client) == "guest"
    after = await count_rows(db)
    left = {name: count for name, count in after.items() if count}
    assert left == {name: before[name] for name in FOR_EVERYONE}


async def test_tapping_delete_account_twice(parent_client: AsyncClient, db: AsyncSession) -> None:
    replies = await asyncio.gather(*(delete_account(parent_client, PASSWORD) for _ in range(4)))
    for reply in replies:
        assert reply.status_code == 204 or reply.json()["detail"] == "Sign in first."
    assert (await db.scalars(select(SignInFailure.email))).all() == []


async def test_deleting_an_account_that_is_being_deleted_already(
    parent: Family, db: AsyncSession
) -> None:
    await db.delete(await check_password(db, parent.email, PASSWORD))
    await db.flush()
    them = Actor(role="parent", parent_id=parent.id, device_id=uuid4())
    async with SessionFactory() as second_tap:
        await finish_first(db, delete_family(second_tap, them, PASSWORD))
    assert (await db.scalars(select(SignInFailure.email))).all() == []


async def test_deleting_one_account_leaves_others(
    parent_client: AsyncClient, other_client: AsyncClient, other_parent: Family
) -> None:
    await sign_in(other_client, other_parent)
    theirs = (await add_child(other_client)).json()
    await delete_account(parent_client, PASSWORD)
    assert (await other_client.get("/api/children")).json() == [theirs]


async def test_the_email_can_be_used_again_after_deleting(
    parent_client: AsyncClient, parent: Family
) -> None:
    await delete_account(parent_client, PASSWORD)
    assert (await sign_up(parent_client, email=parent.email)).status_code == 201
    assert (await parent_client.get("/api/children")).json() == []


async def test_deleting_the_account_signs_out_every_device(
    parent_client: AsyncClient, other_client: AsyncClient, parent: Family
) -> None:
    await sign_in(other_client, parent)
    await delete_account(parent_client, PASSWORD)
    assert await role(other_client) == "guest"


async def test_deleting_the_account_is_not_a_way_to_guess_the_password(
    parent_client: AsyncClient,
) -> None:
    for _ in range(10):
        assert (await delete_account(parent_client, "guess")).status_code == 401
    assert (await delete_account(parent_client, PASSWORD)).status_code == 429
    assert await role(parent_client) == "parent"


async def test_adding_a_child_while_the_account_is_deleted(
    parent_client: AsyncClient, db: AsyncSession
) -> None:
    """Either may win. What must not happen is an error, or a child left without a parent."""
    added, deleted = await asyncio.gather(
        add_child(parent_client), delete_account(parent_client, PASSWORD)
    )
    assert added.status_code in {201, 401}
    assert deleted.status_code == 204
    assert await count_children(db) == 0


async def test_a_child_cannot_be_added_to_a_deleted_family(db: AsyncSession) -> None:
    details = NewChild(nickname="Aina", year=3, avatar="trike", pin="1234")
    with pytest.raises(FamilyGoneError):
        await add_child_to_family(db, uuid4(), details)


async def test_a_deleted_family_is_asked_to_sign_in(
    parent_client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("app.children.service.add_child", AsyncMock(side_effect=FamilyGoneError))
    assert (await add_child(parent_client)).status_code == 401
