"""A goal has one state for a child, in whatever year or edition of the list they practised it."""

from collections.abc import Sequence
from pathlib import Path
from typing import Any

import pytest
from httpx import AsyncClient

from tests.conftest import Clock
from tests.helpers import Kid, play, share
from tests.making.builds import BONE, STOMP, made_game
from tests.progress.test_progress import NOTHING, progress
from tests.syllabus.dinosaur import BONES, HERDS, STOMPS, TAILS, Raw, load_files, small

HERD = HERDS["code"]
YOUNG, OLDER = "Hop, hop, hop", "Meadow sprint"  # What the stand-in makes for Years 1 and 3
OTHER_SCHOOL = {"id": "fossil-school", "name": "Fossil School"}

pytestmark = pytest.mark.usefixtures("stand_in")


async def practise(
    parent: AsyncClient, child: AsyncClient, kid: Kid, title: str = YOUNG, wrong: int = 0, **of: Any
) -> str:
    """Make a quick game, share it and play it once."""
    game = await made_game(parent, **of)
    await share(parent, game, kid)
    reply = await play(child, game, title, wrong)
    assert reply.status_code == 200, reply.text
    return game


def in_short(body: Any) -> list[tuple[str, str, int, int, int]]:
    return [
        (it["code"], it["state"], it["right"], it["asked"], it["plays"]) for it in body["goals"]
    ]


async def codes_of(client: AsyncClient, year: int) -> Sequence[str]:
    body = (await client.get("/api/syllabus/maths", params={"year": year})).json()
    return [
        goal["code"]
        for area in body["areas"]
        for topic in area["topics"]
        for goal in topic["objectives"]
    ]


async def test_a_child_who_moves_up_a_year_keeps_what_they_did(
    tmp_path: Path, parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid, clock: Clock
) -> None:
    """Year 2 begins with last year's marks, and a play of this year is added to them."""
    await load_files(tmp_path, dino=small(HERDS, BONES))
    await practise(parent_client, kids_client, kid, year=1, goals=[HERD])
    before = await progress(parent_client, kid)
    assert in_short(before) == [(HERD, "practising", 20, 20, 1)]

    moved = await parent_client.patch(f"/api/children/{kid.id}", json={"year": 2})
    assert moved.status_code == 200
    assert await progress(parent_client, kid) == before
    clock.move(minutes=5)
    await practise(parent_client, kids_client, kid, wrong=1, year=2, goals=[HERD])
    clock.move(minutes=5)
    assert in_short(await progress(parent_client, kid)) == [(HERD, "doing_well", 39, 40, 2)]

    # Year 3 is a longer game. It's still the same goal, so the oldest play makes room.
    await practise(parent_client, kids_client, kid, OLDER, year=3, goals=[HERD])
    assert in_short(await progress(parent_client, kid)) == [(HERD, "doing_well", 43, 44, 2)]


async def test_it_is_counted_once_in_every_year(
    tmp_path: Path, parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid
) -> None:
    """The page counts the goals of the list it shows, so "1 of 2 practised" is right each year."""
    await load_files(tmp_path, dino=small(HERDS, BONES, {**STOMPS, "years": [2, 3]}))
    for year, title in ((1, YOUNG), (2, YOUNG), (3, OLDER)):
        await practise(parent_client, kids_client, kid, title, year=year, goals=[HERD])
    practised = [it["code"] for it in (await progress(parent_client, kid))["goals"]]
    assert practised == [HERD]
    for year, listed in ((1, [HERD, BONE]), (2, [HERD, STOMP]), (3, [HERD, STOMP]), (4, [])):
        assert await codes_of(parent_client, year) == listed


def edition(*goals: Raw, name: str, offered: bool = True, **changes: Any) -> Raw:
    return small(*goals, edition=name, offered=offered, **changes)


async def test_a_new_edition_keeps_every_mark(
    tmp_path: Path, parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid, clock: Clock
) -> None:
    """The codes are the same, so the goals are. An older game counts too, whenever it's played."""
    await load_files(tmp_path, old=edition(STOMPS, BONES, name="First"))
    game = await practise(parent_client, kids_client, kid, goals=[STOMP, BONE])
    before = await progress(parent_client, kid)
    assert in_short(before) == [
        (STOMP, "practising", 10, 10, 1),
        (BONE, "practising", 10, 10, 1),
    ]

    old = edition(STOMPS, BONES, name="First", offered=False)
    new = edition(TAILS, STOMPS, BONES, name="Second")
    await load_files(tmp_path, old=old, new=new)
    assert await progress(parent_client, kid) == before

    clock.move(minutes=5)
    await practise(parent_client, kids_client, kid, wrong=2, goals=[STOMP])
    clock.move(minutes=5)
    await play(kids_client, game, YOUNG)
    assert in_short(await progress(parent_client, kid)) == [
        (STOMP, "doing_well", 28, 30, 2),
        (BONE, "doing_well", 20, 20, 2),
    ]

    # And back again, if something was wrong with it.
    back = edition(TAILS, STOMPS, BONES, name="Second", offered=False)
    await load_files(tmp_path, old=edition(STOMPS, BONES, name="First"), new=back)
    after = in_short(await progress(parent_client, kid))
    assert after == [(STOMP, "doing_well", 28, 30, 2), (BONE, "doing_well", 20, 20, 2)]


async def test_the_newest_plays_count_whatever_edition_they_were_in(
    tmp_path: Path, parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid, clock: Clock
) -> None:
    """Badly with the old list, and well with the new one. That's one row of plays, not two."""
    await load_files(tmp_path, old=edition(STOMPS, name="First"))
    game = await practise(parent_client, kids_client, kid, wrong=20, goals=[STOMP])
    clock.move(minutes=5)
    await play(kids_client, game, YOUNG, wrong=20)
    assert in_short(await progress(parent_client, kid)) == [(STOMP, "practising", 0, 40, 2)]

    old = edition(STOMPS, name="First", offered=False)
    await load_files(tmp_path, old=old, new=edition(STOMPS, name="Second"))
    clock.move(minutes=5)
    game = await practise(parent_client, kids_client, kid, goals=[STOMP])
    clock.move(minutes=5)
    await play(kids_client, game, YOUNG)
    assert in_short(await progress(parent_client, kid)) == [(STOMP, "doing_well", 40, 40, 2)]


async def test_the_new_edition_says_what_is_shown(
    tmp_path: Path, parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid
) -> None:
    """Its order, its "do together" and its codes. What it doesn't have isn't shown, and is kept."""
    first = edition(STOMPS, BONES, HERDS, name="First")
    await load_files(tmp_path, old=first)
    await practise(parent_client, kids_client, kid, goals=[STOMP, BONE, HERD])
    before = await progress(parent_client, kid)
    assert [it["code"] for it in before["goals"]] == [STOMP, BONE, HERD]

    second = edition(HERDS, {**BONES, "practice": "together"}, STOMPS, name="Second")
    await load_files(tmp_path, old={**first, "offered": False}, new=second)
    assert [it["code"] for it in (await progress(parent_client, kid))["goals"]] == [HERD, STOMP]

    third = edition(HERDS, name="Third")
    await load_files(tmp_path, new={**second, "offered": False}, newest=third)
    assert [it["code"] for it in (await progress(parent_client, kid))["goals"]] == [HERD]

    await load_files(tmp_path, old=first, newest={**third, "offered": False})
    assert await progress(parent_client, kid) == before


async def test_the_same_code_elsewhere_is_another_goal(
    tmp_path: Path, parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid
) -> None:
    """In another subject, or in another curriculum. Only an edition of the same list counts."""
    maths = edition(STOMPS, name="First")
    science = edition(STOMPS, name="First", subject="science")
    await load_files(tmp_path, maths=maths, science=science)
    await practise(parent_client, kids_client, kid, goals=[STOMP])
    assert await progress(parent_client, kid, "science") == NOTHING

    fossils = edition(STOMPS, name="First", curriculum=OTHER_SCHOOL)
    await load_files(tmp_path, maths={**maths, "offered": False}, fossils=fossils)
    assert await progress(parent_client, kid) == NOTHING
