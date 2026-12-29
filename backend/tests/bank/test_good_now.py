"""What comes first for a child: goals they haven't practised, or are still practising (BANK-4)."""

from pathlib import Path

import pytest
from httpx import AsyncClient

from tests.bank.games import BONE, ROAR, STOMP, bank, bank_id, load_bank, quick, take, titles
from tests.helpers import Kid, new_kid, play
from tests.syllabus.dinosaur import BONES, load_files, small


@pytest.fixture
async def filled(tmp_path: Path, dinosaur_list: None) -> Path:
    """In the order of the syllabus: stomps, then roars for Year 3, then bones."""
    folder = tmp_path / "bank"
    await load_bank(
        folder,
        {
            "stomps": quick("Stomps"),
            "both": quick("Stomps and bones", STOMP, BONE, level="medium"),
            "roars": quick("Roars", ROAR, year=3),
            "bones": quick("Bones", BONE),
        },
    )
    return folder


@pytest.fixture
async def aina(parent_client: AsyncClient, kid: Kid) -> Kid:
    """She's in Year 1 here, because that year has two goals."""
    reply = await parent_client.patch(f"/api/children/{kid.id}", json={"year": 1})
    assert reply.status_code == 200
    return kid


async def good(client: AsyncClient, kid: Kid) -> dict[str, bool]:
    """In the order of the list"""
    games = (await bank(client, child_id=kid.id))["games"]
    return {it["title"]: it["good_now"] for it in games}


async def plays(parent: AsyncClient, child: AsyncClient, kid: Kid, slug: str, *wrong: int) -> None:
    """She gets the game and plays it so many times."""
    game = (await take(parent, await bank_id(slug), kid.id)).json()["id"]
    for number in wrong:
        assert (await play(child, game, wrong=number)).status_code == 200


async def test_every_game_of_her_year_when_she_has_not_played(
    parent_client: AsyncClient, aina: Kid, filled: Path
) -> None:
    assert list((await good(parent_client, aina)).items()) == [
        ("Stomps", True),
        ("Stomps and bones", True),
        ("Bones", True),
        ("Roars", False),
    ]


async def test_what_she_does_well_goes_to_the_back(
    parent_client: AsyncClient, kids_client: AsyncClient, aina: Kid, filled: Path
) -> None:
    # Once isn't enough to say that she does it well.
    await plays(parent_client, kids_client, aina, "stomps", 0)
    assert (await good(parent_client, aina))["Stomps"] is True

    await plays(parent_client, kids_client, aina, "stomps", 0)
    assert list((await good(parent_client, aina)).items()) == [
        # It has another goal, which she hasn't practised.
        ("Stomps and bones", True),
        ("Bones", True),
        ("Stomps", False),
        ("Roars", False),
    ]

    # Later it doesn't go so well any more.
    await plays(parent_client, kids_client, aina, "stomps", 12)
    assert (await good(parent_client, aina))["Stomps"] is True


async def test_a_page_begins_with_the_good_ones(
    parent_client: AsyncClient, kids_client: AsyncClient, aina: Kid, tmp_path: Path, filled: Path
) -> None:
    """The order is worked out over all pages, not on each."""
    games = {f"s{n}": quick(f"Stomps {n:02}") for n in range(13)}
    await load_bank(filled, {**games, "bones": quick("Bones", BONE)})
    await plays(parent_client, kids_client, aina, "s0", 0, 0)
    first = (await bank(parent_client, child_id=aina.id))["games"]
    assert [first[0]["title"], first[1]["title"]] == ["Bones", "Stomps 00"]


async def test_the_subjects_take_turns_among_the_good_ones_and_among_the_rest(
    parent_client: AsyncClient, kids_client: AsyncClient, aina: Kid, tmp_path: Path, filled: Path
) -> None:
    await load_files(tmp_path, science=small(BONES, subject="science"))
    await load_bank(
        filled,
        {
            "bones": quick("Bones", BONE),
            "more": quick("More bones", BONE),
            "stomps1": quick("Stomps 1"),
            "stomps2": quick("Stomps 2"),
            "stomps3": quick("Stomps 3"),
            "fossils1": quick("Fossils 1", BONE, subject="science"),
            "fossils2": quick("Fossils 2", BONE, subject="science"),
        },
    )
    await plays(parent_client, kids_client, aina, "bones", 0, 0)
    assert list((await good(parent_client, aina)).items()) == [
        ("Stomps 1", True),
        ("Fossils 1", True),
        ("Stomps 2", True),
        ("Fossils 2", True),
        ("Stomps 3", True),
        ("Bones", False),
        ("More bones", False),
    ]

    # Now the fossils go to the back, and take turns there.
    await plays(parent_client, kids_client, aina, "fossils1", 0, 0)
    assert list(await good(parent_client, aina)) == [
        *("Stomps 1", "Stomps 2", "Stomps 3"),
        *("Bones", "Fossils 1", "More bones", "Fossils 2"),
    ]


async def test_only_with_a_child(parent_client: AsyncClient, aina: Kid, filled: Path) -> None:
    games = (await bank(parent_client))["games"]
    assert [it["title"] for it in games] == ["Stomps", "Stomps and bones", "Roars", "Bones"]
    assert not any(it["good_now"] for it in games)


async def test_each_child_has_their_own(
    parent_client: AsyncClient, kids_client: AsyncClient, aina: Kid, filled: Path
) -> None:
    danish = await new_kid(parent_client, "Danish", "5678")
    await plays(parent_client, kids_client, aina, "stomps", 0, 0)
    his = await good(parent_client, danish)
    # He's in Year 3.
    assert [title for title, is_good in his.items() if is_good] == ["Roars"]


async def test_the_same_code_in_two_subjects_is_two_goals(
    parent_client: AsyncClient, kids_client: AsyncClient, aina: Kid, filled: Path, tmp_path: Path
) -> None:
    await load_files(tmp_path, science=small(BONES, subject="science"))
    await load_bank(
        filled,
        {"bones": quick("Bones", BONE), "fossils": quick("Fossils", BONE, subject="science")},
    )
    await plays(parent_client, kids_client, aina, "bones", 0, 0)
    assert await good(parent_client, aina) == {"Fossils": True, "Bones": False}


async def test_together_with_other_filters(
    parent_client: AsyncClient, aina: Kid, filled: Path
) -> None:
    assert await titles(parent_client, child_id=aina.id, level="medium") == ["Stomps and bones"]
    assert await titles(parent_client, child_id=aina.id, year=3) == ["Roars"]


async def test_a_game_that_is_open_says_so_too(
    parent_client: AsyncClient, aina: Kid, filled: Path
) -> None:
    path = f"/api/bank/{await bank_id('stomps')}"
    assert (await parent_client.get(path)).json()["good_now"] is False
    opened = await parent_client.get(path, params={"child_id": aina.id})
    assert opened.json()["good_now"] is True


async def test_not_for_another_familys_child(
    strangers_client: AsyncClient, aina: Kid, filled: Path
) -> None:
    for path in ("/api/bank", f"/api/bank/{await bank_id('stomps')}"):
        reply = await strangers_client.get(path, params={"child_id": aina.id})
        assert (reply.status_code, reply.json()) == (404, {"detail": "We can't find that child."})


async def test_nor_when_no_subject_is_on(
    parent_client: AsyncClient, strangers_client: AsyncClient, kid: Kid
) -> None:
    """Then nobody asks how it's going with any goal, and that would have refused too."""
    asked = {"child_id": kid.id}
    assert (await parent_client.get("/api/bank", params=asked)).status_code == 200
    assert (await strangers_client.get("/api/bank", params=asked)).status_code == 404
