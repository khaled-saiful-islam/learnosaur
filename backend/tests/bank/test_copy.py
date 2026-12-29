"""Putting a game from the bank in a nest: the family's own copy (BANK-6)."""

import asyncio
from pathlib import Path
from typing import Any
from unittest.mock import AsyncMock
from uuid import UUID, uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.accounts.models import Parent
from app.bank.models import BankGame, BankGameGoal
from app.children.models import Child
from app.children.service import FamilyGoneError
from app.games.models import Game
from tests.bank.games import BONE, STOMP, bank, bank_id, load_bank, quick, take, titles
from tests.bank.games import with_question as change
from tests.helpers import PASSWORD, Family, Kid, finish_first, my_games, play
from tests.making.builds import UseParts
from tests.syllabus.dinosaur import BONES, STOMPS

FILES = {"stomps": quick("Stomps", STOMP, BONE), "bones": quick("Bones", BONE)}


@pytest.fixture
async def folder(tmp_path: Path, dinosaur_list: None) -> Path:
    folder = tmp_path / "bank"
    await load_bank(folder, FILES)
    return folder


@pytest.fixture
async def stomps(folder: Path) -> str:
    return await bank_id("stomps")


async def yours(client: AsyncClient) -> dict[str, str | None]:
    return {it["title"]: it["yours"] for it in (await bank(client))["games"]}


async def copies(db: AsyncSession) -> int:
    return await db.scalar(select(func.count()).select_from(Game)) or 0


async def inside(client: AsyncClient, path: str) -> list[dict[str, Any]]:
    reply = await client.get(path)
    assert reply.status_code == 200, reply.text
    items: list[dict[str, Any]] = reply.json()["content"]["items"]
    return items


async def test_a_copy_is_a_game_like_any_other(
    parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid, stomps: str
) -> None:
    reply = await take(parent_client, stomps, kid.id)
    assert reply.status_code == 201
    game = reply.json()
    assert game == (await parent_client.get(f"/api/games/{game['id']}")).json()
    assert (game["title"], game["subject"], game["year"], game["level"], game["type"]) == (
        "Stomps",
        "maths",
        1,
        "easy",
        "quick",
    )
    assert (game["shared_with"], game["prompt"], game["listen"]) == ([kid.id], None, True)
    assert game["goals"] == [
        {"code": STOMP, "words": STOMPS["words"]},
        {"code": BONE, "words": BONES["words"]},
    ]
    assert game["content"]["items"] == await inside(parent_client, f"/api/bank/{stomps}")
    assert [it["id"] for it in (await parent_client.get("/api/games")).json()] == [game["id"]]

    assert [it["title"] for it in await my_games(kids_client)] == ["Stomps"]
    assert (await play(kids_client, game["id"])).json() == {"stars": 3, "best_stars": 3}
    progress = f"/api/children/{kid.id}/progress?subject=maths"
    practised = (await parent_client.get(progress)).json()["goals"]
    assert [it["code"] for it in practised] == [STOMP, BONE]


async def test_for_nobody_yet_or_for_both(
    parent_client: AsyncClient, kid: Kid, brother: Kid, folder: Path
) -> None:
    for_nobody = await take(parent_client, await bank_id("stomps"))
    assert (for_nobody.status_code, for_nobody.json()["shared_with"]) == (201, [])
    for_both = await take(parent_client, await bank_id("bones"), kid.id, brother.id, kid.id)
    assert for_both.json()["shared_with"] == [kid.id, brother.id]


async def test_the_bank_says_which_ones_they_have(parent_client: AsyncClient, stomps: str) -> None:
    assert await yours(parent_client) == {"Stomps": None, "Bones": None}
    game = (await take(parent_client, stomps)).json()["id"]
    assert await yours(parent_client) == {"Stomps": game, "Bones": None}
    assert (await parent_client.get(f"/api/bank/{stomps}")).json()["yours"] == game


async def test_asked_twice_it_is_one_copy_and_nobody_loses_it(
    parent_client: AsyncClient, kid: Kid, brother: Kid, stomps: str, db: AsyncSession
) -> None:
    first = (await take(parent_client, stomps, kid.id)).json()
    for child_ids, has_it in (
        ([brother.id], [kid.id, brother.id]),
        ([], [kid.id, brother.id]),
        ([kid.id], [kid.id, brother.id]),
    ):
        again = await take(parent_client, stomps, *child_ids)
        assert (again.status_code, again.json()["id"]) == (200, first["id"])
        assert again.json()["shared_with"] == has_it
    assert await copies(db) == 1


async def test_asked_many_times_at_the_same_moment(
    parent_client: AsyncClient, kid: Kid, brother: Kid, stomps: str, db: AsyncSession
) -> None:
    asked = [[kid.id], [brother.id], []] * 4
    replies = await asyncio.gather(*(take(parent_client, stomps, *it) for it in asked))
    assert sorted(it.status_code for it in replies) == [200] * 11 + [201]
    [game] = {it.json()["id"] for it in replies}
    assert await copies(db) == 1
    opened = (await parent_client.get(f"/api/games/{game}")).json()
    assert opened["shared_with"] == [kid.id, brother.id]


async def test_it_does_not_count_towards_the_ten(parent_client: AsyncClient, stomps: str) -> None:
    before = (await parent_client.get("/api/builds/left")).json()
    await take(parent_client, stomps)
    assert (await parent_client.get("/api/builds/left")).json() == before


async def test_deleted_and_taken_again(parent_client: AsyncClient, stomps: str) -> None:
    first = (await take(parent_client, stomps)).json()["id"]
    assert (await parent_client.delete(f"/api/games/{first}")).status_code == 204
    assert (await yours(parent_client))["Stomps"] is None
    again = await take(parent_client, stomps)
    assert again.status_code == 201
    assert again.json()["id"] != first


async def test_a_game_that_was_taken_out_meanwhile(
    parent_client: AsyncClient, stomps: str, folder: Path, db: AsyncSession
) -> None:
    await load_bank(folder, {"bones": FILES["bones"]})
    reply = await take(parent_client, stomps)
    assert reply.status_code == 404
    assert reply.json()["detail"] == (
        "This game isn't in the Games bank any more. Choose another one."
    )
    assert await copies(db) == 0


async def test_a_copy_outlives_its_game_in_the_bank(
    parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid, stomps: str, folder: Path
) -> None:
    game = (await take(parent_client, stomps, kid.id)).json()
    await load_bank(folder, {"stomps": {**FILES["stomps"], "retired": True}})
    assert await titles(parent_client) == []
    assert (await parent_client.get(f"/api/games/{game['id']}")).json() == game
    assert (await play(kids_client, game["id"])).status_code == 200
    # The reply to the first time may have been lost, so asking again isn't an error.
    again = await take(parent_client, stomps)
    assert (again.status_code, again.json()) == (200, game)


async def test_a_correction_does_not_reach_a_copy(
    parent_client: AsyncClient, stomps: str, folder: Path
) -> None:
    """It may have been changed by the parent, and a child may be in the middle of a round."""
    game = (await take(parent_client, stomps)).json()
    await load_bank(folder, {**FILES, "stomps": change(FILES["stomps"], 1, why="Corrected.")})
    assert (await parent_client.get(f"/api/games/{game['id']}")).json() == game
    assert (await inside(parent_client, f"/api/bank/{stomps}"))[0]["why"] == "Corrected."


async def test_what_a_parent_changes_is_only_theirs(
    parent_client: AsyncClient, strangers_client: AsyncClient, stomps: str, stand_in: UseParts
) -> None:
    before = await inside(parent_client, f"/api/bank/{stomps}")
    mine = f"/api/games/{(await take(parent_client, stomps)).json()['id']}"
    theirs = f"/api/games/{(await take(strangers_client, stomps)).json()['id']}"
    assert mine != theirs

    changed = {**before[0], "why": "Count one more egg."}
    reply = await parent_client.put(f"{mine}/items/q1", json={**changed, "instead_of": before[0]})
    assert reply.status_code == 200, reply.text
    assert (await parent_client.delete(f"{mine}/items/q2")).status_code == 200
    assert await inside(parent_client, mine) == [changed, *before[2:]]

    assert await inside(strangers_client, theirs) == before
    assert await inside(strangers_client, f"/api/bank/{stomps}") == before
    assert (await parent_client.delete(mine)).status_code == 204
    assert await inside(strangers_client, theirs) == before


async def test_nothing_of_another_family_is_in_any_answer(
    parent_client: AsyncClient, strangers_client: AsyncClient, kid: Kid, stomps: str
) -> None:
    game = (await take(parent_client, stomps, kid.id)).json()["id"]
    taken = await take(strangers_client, stomps)
    assert taken.status_code == 201
    await strangers_client.delete(f"/api/games/{taken.json()['id']}")
    answers = [
        taken,
        await strangers_client.get("/api/bank"),
        await strangers_client.get(f"/api/bank/{stomps}"),
        await strangers_client.get(f"/api/bank/{stomps}/round"),
        await strangers_client.get(f"/api/bank/{game}"),
    ]
    assert [it.status_code for it in answers] == [201, 200, 200, 200, 404]
    for answer in answers:
        assert not any(it in answer.text for it in (game, kid.id, kid.nickname))
    assert await yours(strangers_client) == {"Stomps": None, "Bones": None}


async def test_not_for_another_familys_child(
    strangers_client: AsyncClient, kid: Kid, stomps: str, db: AsyncSession
) -> None:
    for child_id in (kid.id, str(uuid4())):
        reply = await take(strangers_client, stomps, child_id)
        assert (reply.status_code, reply.json()) == (404, {"detail": "We can't find that child."})
    # Nothing is half done.
    assert await copies(db) == 0


@pytest.mark.parametrize("body", [{}, {"child_ids": None}, {"child_ids": ["Aina"]}, {"child": []}])
async def test_a_body_that_makes_no_sense(
    parent_client: AsyncClient, stomps: str, body: Any
) -> None:
    reply = await parent_client.post(f"/api/bank/{stomps}/copy", json=body)
    assert reply.status_code == 422


async def test_deleting_a_family_leaves_the_bank_whole(
    parent_client: AsyncClient, kid: Kid, stomps: str, strangers_client: AsyncClient
) -> None:
    before = await inside(strangers_client, f"/api/bank/{stomps}")
    listed = await bank(strangers_client)
    await take(parent_client, stomps, kid.id)
    gone = await parent_client.request("DELETE", "/api/account", json={"password": PASSWORD})
    assert gone.status_code == 204
    assert await bank(strangers_client) == listed
    assert await inside(strangers_client, f"/api/bank/{stomps}") == before


async def test_deleting_a_row_of_the_bank_leaves_the_copy(
    parent_client: AsyncClient, stomps: str, db: AsyncSession
) -> None:
    """The app never does this. If somebody does it by hand, no family loses a game."""
    game = (await take(parent_client, stomps)).json()
    await db.execute(delete(BankGame))
    await db.commit()
    assert await db.scalar(select(func.count()).select_from(BankGameGoal)) == 0
    assert (await parent_client.get(f"/api/games/{game['id']}")).json() == game


# At the same moment


async def test_the_other_parent_waits_and_gets_the_same_copy(
    parent_client: AsyncClient, parent: Family, kid: Kid, stomps: str, db: AsyncSession
) -> None:
    """Without waiting its turn, it wouldn't see the first one's copy, and would make another."""
    await db.execute(select(Parent.id).where(Parent.id == parent.id).with_for_update())
    facts = {it: FILES["stomps"][it] for it in ("title", "subject", "year", "level", "content")}
    first = Game(parent_id=parent.id, bank_game_id=UUID(stomps), **facts)
    db.add(first)
    await db.flush()
    reply = await finish_first(db, take(parent_client, stomps, kid.id))
    assert (reply.status_code, reply.json()["id"]) == (200, str(first.id))
    assert reply.json()["shared_with"] == [kid.id]
    assert await copies(db) == 1


async def test_retired_while_a_parent_takes_it(
    parent_client: AsyncClient, stomps: str, db: AsyncSession
) -> None:
    await db.execute(update(BankGame).values(retired=True))
    reply = await finish_first(db, take(parent_client, stomps))
    assert reply.status_code == 404
    assert await copies(db) == 0


async def test_the_loader_waits_for_a_parent_who_takes_one(
    parent_client: AsyncClient, stomps: str, folder: Path, db: AsyncSession
) -> None:
    held = select(BankGame.id).where(BankGame.id == UUID(stomps))
    await db.execute(held.with_for_update(read=True))
    corrected = change(FILES["stomps"], 1, why="Corrected.")
    await finish_first(db, load_bank(folder, {**FILES, "stomps": corrected}))
    assert (await inside(parent_client, f"/api/bank/{stomps}"))[0]["why"] == "Corrected."


async def test_loading_while_parents_take_games(
    parent_client: AsyncClient,
    strangers_client: AsyncClient,
    stomps: str,
    folder: Path,
    db: AsyncSession,
) -> None:
    """Each copy is whole: the old game or the corrected one, never a bit of both."""
    old = FILES["stomps"]
    new = quick("Bones only", BONE)

    async def load_both() -> None:
        for raw in (new, old) * 4:
            await load_bank(folder, {**FILES, "stomps": raw})

    async def take_and_delete(client: AsyncClient) -> list[tuple[str, int]]:
        seen = []
        for _ in range(8):
            game = (await take(client, stomps)).json()
            seen.append((game["title"], len(game["goals"])))
            await client.delete(f"/api/games/{game['id']}")
        return seen

    _, mine, theirs = await asyncio.gather(
        load_both(), take_and_delete(parent_client), take_and_delete(strangers_client)
    )
    assert {*mine, *theirs} <= {("Stomps", 2), ("Bones only", 1)}
    assert await copies(db) == 0


async def test_taking_it_for_a_child_who_is_being_deleted(
    parent_client: AsyncClient, kid: Kid, brother: Kid, stomps: str, db: AsyncSession
) -> None:
    await db.execute(delete(Child).where(Child.id == UUID(brother.id)))
    reply = await finish_first(db, take(parent_client, stomps, brother.id))
    assert reply.status_code == 404
    assert await copies(db) == 0


async def test_a_sister_who_is_being_deleted_does_not_matter(
    parent_client: AsyncClient, kid: Kid, brother: Kid, stomps: str, db: AsyncSession
) -> None:
    """She has the game, and it's for him."""
    await take(parent_client, stomps, kid.id)
    await db.execute(delete(Child).where(Child.id == UUID(kid.id)))
    reply = await finish_first(db, take(parent_client, stomps, brother.id))
    assert (reply.status_code, reply.json()["shared_with"]) == (200, [brother.id])


async def test_taking_it_while_the_account_is_deleted(
    parent_client: AsyncClient, parent: Family, stomps: str, db: AsyncSession
) -> None:
    await db.execute(delete(Parent).where(Parent.id == parent.id))
    reply = await finish_first(db, take(parent_client, stomps))
    assert (reply.status_code, reply.json()["detail"]) == (401, "Sign in first.")


async def test_a_parent_whose_family_is_gone_is_asked_to_sign_in(
    parent_client: AsyncClient, stomps: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("app.bank.service.copy_game", AsyncMock(side_effect=FamilyGoneError))
    assert (await take(parent_client, stomps)).status_code == 401
