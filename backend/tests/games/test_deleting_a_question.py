"""A parent deletes one question (SHARE-4, D-32). No AI is asked."""

import asyncio
from collections.abc import Sequence
from typing import Any
from uuid import UUID, uuid4

import pytest
from httpx import AsyncClient, Response
from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.accounts.models import Parent
from app.games.models import Game, GameGoal
from app.syllabus.models import Objective
from tests.helpers import (
    Family,
    Kid,
    finish,
    finish_first,
    new_game,
    play,
    sample,
    share,
    start,
    tries_for,
)
from tests.making.builds import UseParts
from tests.making.test_changing import SlowCheck, change, items_of

SPRINT, TWINS, NESTS = "Meadow sprint", "Times table twins", "Rounding nests"
NO_GAME = {"detail": "We can't find that game."}
TOO_FEW = {
    "detail": "A game needs at least 6 questions. "
    "Delete the whole game instead, or change this one."
}


async def remove(client: AsyncClient, game: str, item: str) -> Response:
    return await client.delete(f"/api/games/{game}/items/{item}")


async def keep_only(db: AsyncSession, game: str, ids: Sequence[str], **changes: Any) -> None:
    """The game as if it had always had only these. `changes` is for each question, by its ID."""
    stored = (await db.scalars(select(Game).where(Game.id == UUID(game)))).one()
    key = "pairs" if stored.content["type"] == "match" else "items"
    items = [it | changes.get(it["id"], {}) for it in stored.content[key] if it["id"] in ids]
    content = {**stored.content, key: items}
    await db.execute(update(Game).where(Game.id == UUID(game)).values(content=content))
    await db.commit()


def first(count: int) -> list[str]:
    return [f"i{number}" for number in range(1, count + 1)]


@pytest.fixture
async def sprint(parent: Family) -> str:
    return await new_game(parent, SPRINT)


async def goals_of(db: AsyncSession, game: str) -> set[str]:
    found = await db.scalars(
        select(Objective.code)
        .join(GameGoal, GameGoal.objective_id == Objective.id)
        .where(GameGoal.game_id == UUID(game))
    )
    return set(found)


@pytest.mark.parametrize("title", [SPRINT, TWINS, NESTS, "Number line-up", "Find the slip"])
async def test_it_goes_and_the_rest_stays_as_it_was(
    parent_client: AsyncClient, parent: Family, title: str
) -> None:
    """There's no AI in the tests, so asking it would fail."""
    game = await new_game(parent, title)
    before = await items_of(parent_client, game)
    reply = await remove(parent_client, game, "i3")
    assert reply.status_code == 200, reply.text
    assert reply.json() == (await parent_client.get(f"/api/games/{game}")).json()
    after = await items_of(parent_client, game)
    assert after == {name: it for name, it in before.items() if name != "i3"}
    assert list(after) == [name for name in before if name != "i3"]


async def test_one_that_is_gone_already_gives_the_game_as_it_is(
    parent_client: AsyncClient, sprint: str
) -> None:
    """The reply got lost, or the other parent was first."""
    one = await remove(parent_client, sprint, "i3")
    again = await remove(parent_client, sprint, "i3")
    assert (again.status_code, again.json()) == (200, one.json())
    assert (await remove(parent_client, sprint, "i99")).json() == one.json()


async def test_a_game_keeps_six(parent_client: AsyncClient, sprint: str, db: AsyncSession) -> None:
    await keep_only(db, sprint, first(7))
    assert (await remove(parent_client, sprint, "i1")).status_code == 200
    refused = await remove(parent_client, sprint, "i2")
    assert (refused.status_code, refused.json()) == (409, TOO_FEW)
    assert list(await items_of(parent_client, sprint)) == ["i2", "i3", "i4", "i5", "i6", "i7"]
    # This one went a moment ago, so there's nothing to refuse.
    assert (await remove(parent_client, sprint, "i1")).status_code == 200


async def test_an_older_game_with_fewer_keeps_them_all(
    parent_client: AsyncClient, sprint: str, db: AsyncSession
) -> None:
    await keep_only(db, sprint, first(4))
    assert (await remove(parent_client, sprint, "i1")).json() == TOO_FEW


async def test_a_nest_keeps_its_last_egg(
    parent_client: AsyncClient, game: str, db: AsyncSession
) -> None:
    # The first four go to 30, the next four to 40, and one to 50.
    await keep_only(db, game, first(9))
    refused = await remove(parent_client, game, "i9")
    assert refused.status_code == 409
    assert refused.json() == {
        "detail": "It's the last egg for the nest \"50\", and a nest can't be empty. "
        "Change this question instead, or delete another one."
    }
    assert (await remove(parent_client, game, "i1")).status_code == 200
    assert len(await items_of(parent_client, game)) == 8


async def test_a_table_keeps_four_pairs(
    parent_client: AsyncClient, parent: Family, db: AsyncSession
) -> None:
    game = await new_game(parent, TWINS)
    # Five pairs on the first table, and four on the second
    second = {f"i{number}": {"table": 2} for number in range(6, 10)}
    await keep_only(db, game, first(9), **second)
    refused = await remove(parent_client, game, "i6")
    assert refused.status_code == 409
    assert refused.json() == {
        "detail": "This pair always comes together with three others, and a child needs all four "
        "to choose from. Change this pair instead."
    }
    assert (await remove(parent_client, game, "i1")).status_code == 200
    # Now the first table has four too.
    assert (await remove(parent_client, game, "i2")).status_code == 409
    assert list(await items_of(parent_client, game)) == [f"i{number}" for number in range(2, 10)]


async def test_with_one_table_only_the_number_of_questions_counts(
    parent_client: AsyncClient, parent: Family, db: AsyncSession
) -> None:
    game = await new_game(parent, TWINS)
    await keep_only(db, game, first(7))
    assert (await remove(parent_client, game, "i1")).status_code == 200
    assert (await remove(parent_client, game, "i2")).json() == TOO_FEW


async def test_a_goal_goes_with_its_last_question(
    parent_client: AsyncClient, sprint: str, db: AsyncSession
) -> None:
    """CURR-6. Otherwise the page would say that the game practises something it never asks."""
    questions = await items_of(parent_client, sprint)
    everything = {"3Ni.07", "3Ni.04", "3Nc.02", "3Ni.03"}
    assert await goals_of(db, sprint) == everything
    ids = {
        goal: [n for n, it in questions.items() if it.get("goal") == goal] for goal in everything
    }
    [only] = ids["3Ni.03"]
    one, other = ids["3Ni.04"]
    assert "3Ni.04" in str((await remove(parent_client, sprint, one)).json()["goals"])
    assert await goals_of(db, sprint) == everything
    left = (await remove(parent_client, sprint, only)).json()
    assert {it["code"] for it in left["goals"]} == everything - {"3Ni.03"}
    await remove(parent_client, sprint, other)
    assert await goals_of(db, sprint) == {"3Ni.07", "3Nc.02"}


async def test_what_was_practised_with_it_still_counts(
    parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid, sprint: str
) -> None:
    """CURR-7, D-28. The same as when a whole game is deleted."""
    await share(parent_client, sprint, kid)
    await play(kids_client, sprint)
    path = f"/api/children/{kid.id}/progress?subject=maths"
    before = (await parent_client.get(path)).json()
    assert "3Ni.03" in {it["code"] for it in before["goals"]}
    [only] = [
        name
        for name, it in (await items_of(parent_client, sprint)).items()
        if it.get("goal") == "3Ni.03"
    ]
    assert (await remove(parent_client, sprint, only)).status_code == 200
    assert (await parent_client.get(path)).json() == before
    # Playing on says nothing new about a goal it no longer has.
    await play(kids_client, sprint)
    after = {it["code"]: it["plays"] for it in (await parent_client.get(path)).json()["goals"]}
    assert (after["3Ni.03"], after["3Ni.04"]) == (1, 2)


async def test_a_game_without_goals(parent_client: AsyncClient, game: str) -> None:
    assert (await remove(parent_client, game, "i1")).json()["goals"] == []


async def test_a_child_who_is_playing_finishes_with_it(
    parent_client: AsyncClient, kids_client: AsyncClient, shared_game: str
) -> None:
    round_id = str(uuid4())
    asked = [
        it["id"]
        for it in (await start(kids_client, shared_game, round_id)).json()["content"]["items"]
    ]
    assert (await remove(parent_client, shared_game, asked[0])).status_code == 200
    reply = await finish(kids_client, round_id, dict.fromkeys(asked, 1))
    assert (reply.status_code, reply.json()) == (200, {"stars": 3, "best_stars": 3})
    # The next round doesn't have it.
    for _ in range(5):
        again = (await start(kids_client, shared_game)).json()["content"]["items"]
        assert asked[0] not in {it["id"] for it in again}


async def test_only_the_parent_who_has_the_game(
    parent_client: AsyncClient, strangers_client: AsyncClient, kids_client: AsyncClient, game: str
) -> None:
    before = await items_of(parent_client, game)
    for client, id_ in ((strangers_client, game), (parent_client, str(uuid4()))):
        reply = await remove(client, id_, "i1")
        assert (reply.status_code, reply.json()) == (404, NO_GAME)
    assert (await remove(kids_client, game, "i1")).status_code == 403
    assert await items_of(parent_client, game) == before


async def test_a_subject_that_is_not_offered_any_more(
    parent_client: AsyncClient, sprint: str, db: AsyncSession
) -> None:
    """Changing a question needs AI, so that's closed then. This doesn't."""
    await db.execute(update(Game).values(subject="science"))
    await db.commit()
    assert (await remove(parent_client, sprint, "i1")).status_code == 200


async def test_two_parents_delete_at_the_same_moment(
    parent_client: AsyncClient, sprint: str, db: AsyncSession
) -> None:
    """They wait for each other. So nobody's comes back, and six always stay."""
    await keep_only(db, sprint, first(9))
    replies = await asyncio.gather(
        *(remove(parent_client, sprint, it) for it in [*first(5), *first(5)])
    )
    left = await items_of(parent_client, sprint)
    assert len(left) == 6
    assert {it.status_code for it in replies} == {200, 409}
    for item, reply in zip([*first(5), *first(5)], replies, strict=True):
        assert (reply.status_code == 200) == (item not in left)


async def test_deleting_one_while_another_is_being_changed(
    parent_client: AsyncClient, stand_in: UseParts, sprint: str
) -> None:
    slow = SlowCheck()
    stand_in(check=slow.check)
    changing = asyncio.create_task(change(parent_client, sprint, "i3", why="Three fives."))
    await slow.is_asked()
    assert (await remove(parent_client, sprint, "i4")).status_code == 200
    slow.go_on.set()
    assert (await changing).status_code == 200
    after = await items_of(parent_client, sprint)
    assert after["i3"]["why"] == "Three fives."
    assert "i4" not in after


async def test_deleting_the_one_that_is_being_changed(
    parent_client: AsyncClient, stand_in: UseParts, sprint: str
) -> None:
    slow = SlowCheck()
    stand_in(check=slow.check)
    changing = asyncio.create_task(change(parent_client, sprint, "i3", why="Three fives."))
    await slow.is_asked()
    assert (await remove(parent_client, sprint, "i3")).status_code == 200
    slow.go_on.set()
    reply = await changing
    assert (reply.status_code, reply.json()["detail"]) == (404, "We can't find that question.")
    assert "i3" not in await items_of(parent_client, sprint)


async def test_a_pair_that_goes_is_in_nobodys_way(
    parent_client: AsyncClient, stand_in: UseParts, parent: Family
) -> None:
    """The change was checked beside more pairs than there are now, so it's still right."""
    twins = await new_game(parent, TWINS)
    slow = SlowCheck()
    stand_in(check=slow.check)
    changing = asyncio.create_task(change(parent_client, twins, "i1", why="Four threes."))
    await slow.is_asked()
    assert (await remove(parent_client, twins, "i2")).status_code == 200
    slow.go_on.set()
    assert (await changing).status_code == 200
    assert (await items_of(parent_client, twins))["i1"]["why"] == "Four threes."


async def test_while_a_child_starts_and_finishes(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    brothers_client: AsyncClient,
    kid: Kid,
    brother: Kid,
    parent: Family,
) -> None:
    """Everything at once, in no set order. Nobody gets an error."""
    game = await new_game(parent, SPRINT)
    await share(parent_client, game, kid, brother)

    async def whole_round(device: AsyncClient) -> Response:
        round_id = str(uuid4())
        started = await start(device, game, round_id)
        asked = [it["id"] for it in started.json()["content"]["items"]]
        return await finish(device, round_id, dict.fromkeys(asked, 1))

    replies = await asyncio.gather(
        *(whole_round(device) for device in (kids_client, brothers_client) for _ in range(5)),
        *(remove(parent_client, game, it) for it in first(12)),
    )
    assert {it.status_code for it in replies} == {200}
    assert len(await items_of(parent_client, game)) == 12


async def test_while_the_game_or_the_family_is_deleted(
    parent_client: AsyncClient, parent: Family, sprint: str, db: AsyncSession
) -> None:
    replies = await asyncio.gather(
        *(remove(parent_client, sprint, it) for it in first(6)),
        parent_client.delete(f"/api/games/{sprint}"),
    )
    assert {it.status_code for it in replies} <= {200, 204, 404}
    other = await new_game(parent, SPRINT)
    await db.execute(delete(Parent).where(Parent.id == parent.id))
    assert (await finish_first(db, remove(parent_client, other, "i1"))).status_code in {401, 404}


def test_the_nests_of_the_sample_are_as_these_tests_think() -> None:
    items = sample(NESTS).content.model_dump()["items"]
    assert [it["group"] for it in items[:9]] == ["g30"] * 4 + ["g40"] * 4 + ["g50"]
    assert len(tries_for(NESTS)) == 18
