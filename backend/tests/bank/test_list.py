"""What a parent finds in the bank: filters, pages, words, and what's inside a game."""

from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from typing import Any
from uuid import uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy import event, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import engine
from app.games.models import Game, Round
from app.making.models import Build
from tests.bank.games import BONE, HOLE, ROAR, STOMP, bank, bank_id, load_bank, quick, take, titles
from tests.helpers import Kid
from tests.syllabus.dinosaur import BONES, STOMPS, Raw, load_files, small


@pytest.fixture
def folder(tmp_path: Path, dinosaur_list: None) -> Path:
    return tmp_path / "bank"


def many(number: int) -> dict[str, Raw]:
    """Games of Year 1 with two goals each, "Game 01" and so on"""
    return {f"g{n}": quick(f"Game {n:02}", STOMP, BONE) for n in range(1, number + 1)}


async def test_what_a_parent_sees_of_a_game(folder: Path, parent_client: AsyncClient) -> None:
    raw = quick("Bones and stomps", BONE, STOMP, count=11, level="medium")
    await load_bank(folder, {"maths-y1-medium-bones": raw})
    assert await bank(parent_client) == {
        "games": [
            {
                "id": await bank_id("maths-y1-medium-bones"),
                "title": "Bones and stomps",
                "type": "quick",
                "subject": "maths",
                "year": 1,
                "level": "medium",
                "topic": "Bones",
                "questions": 11,
                # In the order of the syllabus
                "goals": [
                    {"code": STOMP, "words": STOMPS["words"]},
                    {"code": BONE, "words": BONES["words"]},
                ],
                "yours": None,
                "good_now": False,
            }
        ],
        "page": 1,
        "pages": 1,
        "total": 1,
    }


async def test_pairs_are_counted_too(folder: Path, parent_client: AsyncClient) -> None:
    pairs = [
        {"id": f"p{n}", "left": f"{n} + 1", "right": str(n + 1), "why": "One more.", "goal": STOMP}
        for n in range(10)
    ]
    await load_bank(folder, {"m": quick("Twins", content={"type": "match", "pairs": pairs})})
    [game] = (await bank(parent_client))["games"]
    assert (game["type"], game["questions"]) == ("match", 10)


async def test_an_empty_bank_has_one_empty_page(parent_client: AsyncClient) -> None:
    empty: dict[str, Any] = {"games": [], "page": 1, "pages": 1, "total": 0}
    assert await bank(parent_client) == empty
    assert await bank(parent_client, page=7) == empty


async def test_choosing_a_year_a_subject_and_a_level(
    folder: Path, tmp_path: Path, parent_client: AsyncClient
) -> None:
    await load_files(tmp_path, science=small(BONES, subject="science"))
    await load_bank(
        folder,
        {
            "a": quick("Easy stomps"),
            "b": quick("Hard stomps", level="advanced"),
            "c": quick("Holes", HOLE, year=2),
            "d": quick("Bones of science", BONE, subject="science"),
        },
    )
    assert await titles(parent_client, year=2) == ["Holes"]
    assert await titles(parent_client, year=6) == []
    assert await titles(parent_client, subject="science") == ["Bones of science"]
    assert await titles(parent_client, level="advanced") == ["Hard stomps"]
    assert await titles(parent_client, year=1, subject="maths", level="easy") == ["Easy stomps"]
    assert len(await titles(parent_client)) == 4


async def test_looking_for_words(folder: Path, parent_client: AsyncClient) -> None:
    """In the title, the topic and the words of the goals"""
    await load_bank(
        folder,
        {
            "a": quick("Thunder"),
            "b": quick("50% of_it", BONE),
            "c": quick("5000 of it", HOLE, year=2),
            "d": quick("Up / down \\ up", ROAR, year=3),
        },
    )

    async def found(words: str) -> list[str]:
        return sorted(await titles(parent_client, search=words))

    assert await found("thunder") == ["Thunder"]
    assert await found("  tHuNd  ") == ["Thunder"]
    assert await found("TAILS AND") == ["Thunder"]
    assert await found("longest") == ["50% of_it"]
    # Each word has to be somewhere, in any order.
    assert await found("eggs thunder") == ["Thunder"]
    assert await found("bones thunder") == []
    # These mean "anything" to a database.
    assert await found("50%") == ["50% of_it"]
    assert await found("%") == ["50% of_it"]
    assert await found("of_it") == ["50% of_it"]
    assert await found("_") == ["50% of_it"]
    assert await found("/") == await found("\\") == ["Up / down \\ up"]
    assert await found("'; drop table bank_games; --") == []
    assert len(await found("")) == len(await found("   ")) == 4


async def test_words_typed_on_an_iphone(folder: Path, parent_client: AsyncClient) -> None:
    """It makes every quote a curly one."""
    await load_bank(folder, {"a": quick('Rex\'s "big" stomps'), "b": quick("Stomps")})
    assert await titles(parent_client, search="rex\u2019s \u201cbig\u201d") == [
        'Rex\'s "big" stomps'
    ]


async def test_a_letter_a_database_cannot_store_is_no_error(
    folder: Path, parent_client: AsyncClient
) -> None:
    await load_bank(folder, {"a": quick("Stomps")})
    assert await titles(parent_client, search="stomps\0") == ["Stomps"]


@pytest.mark.parametrize(
    "wrong",
    [
        {"year": 0},
        {"year": 7},
        {"year": "one"},
        {"subject": "stomping"},
        {"level": "hard"},
        {"page": 0},
        {"page": "last"},
        {"search": "a" * 81},
        {"child_id": "aina"},
    ],
)
async def test_what_makes_no_sense_is_refused(
    parent_client: AsyncClient, wrong: dict[str, Any]
) -> None:
    reply = await parent_client.get("/api/bank", params=wrong)
    assert (reply.status_code, reply.json()["fields"]) == (422, list(wrong))


async def test_twelve_on_a_page(folder: Path, parent_client: AsyncClient) -> None:
    await load_bank(folder, many(25))
    pages = [await bank(parent_client, page=page) for page in (1, 2, 3)]
    assert [len(it["games"]) for it in pages] == [12, 12, 1]
    assert [(it["page"], it["pages"], it["total"]) for it in pages] == [
        (1, 3, 25),
        (2, 3, 25),
        (3, 3, 25),
    ]
    everything = [game["title"] for it in pages for game in it["games"]]
    assert everything == [f"Game {n:02}" for n in range(1, 26)]
    # Somebody else may have filtered or retired some meanwhile.
    assert await bank(parent_client, page=4) == pages[2]
    assert await bank(parent_client, page=10**30) == pages[2]
    assert (await bank(parent_client, page=3, search="game 1"))["pages"] == 1


async def test_a_full_page_is_the_last_one(folder: Path, parent_client: AsyncClient) -> None:
    await load_bank(folder, many(12))
    assert (await bank(parent_client))["pages"] == 1


async def test_the_order_is_that_of_the_syllabus(folder: Path, parent_client: AsyncClient) -> None:
    """Topic, level, title. Neither the names nor the codes are in that order."""
    await load_bank(
        folder,
        {
            "b": quick("A bone", BONE),
            "c": quick("Advanced feet", level="advanced"),
            "d": quick("Medium feet", level="medium"),
            "e": quick("Zigzag feet"),
            "f": quick("Big feet"),
        },
    )
    in_order = ["Big feet", "Zigzag feet", "Medium feet", "Advanced feet", "A bone"]
    assert await titles(parent_client) == in_order
    assert await titles(parent_client, subject="maths") == in_order


async def test_the_subjects_take_turns(
    folder: Path, tmp_path: Path, parent_client: AsyncClient
) -> None:
    """Otherwise a parent sees a page of Maths, and doesn't know that there's more. Each keeps its
    own order, and when one runs out, the other goes on."""
    await load_files(tmp_path, science=small(BONES, subject="science"))
    fossils = {
        f"s{n}": quick(f"Fossils {n:02}", BONE, subject="science", level=level)
        for n, level in ((1, "medium"), (2, "easy"), (3, "advanced"))
    }
    await load_bank(folder, {**fossils, **many(22)})
    in_turns = [
        *("Game 01", "Fossils 02", "Game 02", "Fossils 01", "Game 03", "Fossils 03"),
        *(f"Game {n:02}" for n in range(4, 23)),
    ]
    pages = [await titles(parent_client, page=page) for page in (1, 2, 3)]
    assert [title for page in pages for title in page] == in_turns
    # The same from page to page, however often they turn back.
    assert [await titles(parent_client, page=page) for page in (1, 2, 3)] == pages
    assert await titles(parent_client, subject="science") == [
        "Fossils 02",
        "Fossils 01",
        "Fossils 03",
    ]


async def test_two_goals_of_one_topic_are_one_shelf(
    folder: Path, tmp_path: Path, parent_client: AsyncClient
) -> None:
    """Otherwise a shelf would begin again with its easy games."""
    jumps = {**STOMPS, "code": "1Dd.09", "words": "Jump once for each egg"}
    await load_files(tmp_path, science=small(STOMPS, jumps, subject="science"))
    await load_bank(
        folder,
        {
            "a": quick("Hard stomps", level="advanced", subject="science"),
            "b": quick("Easy jumps", "1Dd.09", subject="science"),
        },
    )
    assert await titles(parent_client) == ["Easy jumps", "Hard stomps"]


@contextmanager
def queries() -> Iterator[list[str]]:
    seen: list[str] = []

    def note(_: Any, __: Any, statement: str, *___: Any) -> None:
        seen.append(statement)

    event.listen(engine.sync_engine, "before_cursor_execute", note)
    yield seen
    event.remove(engine.sync_engine, "before_cursor_execute", note)


async def test_72_games_need_no_more_queries_than_one(
    folder: Path, parent_client: AsyncClient, kid: Kid
) -> None:
    async def needed(games: int) -> int:
        await load_bank(folder, many(games))
        with queries() as seen:
            assert (await bank(parent_client, child_id=kid.id))["total"] == games
        return len(seen)

    assert await needed(1) == await needed(72)


async def test_looking_inside(folder: Path, parent_client: AsyncClient) -> None:
    raw = quick("Stomps", count=10)
    await load_bank(folder, {"a": raw})
    [listed] = (await bank(parent_client))["games"]
    opened = (await parent_client.get(f"/api/bank/{listed['id']}")).json()
    assert {name: it for name, it in opened.items() if name != "content"} == listed
    items = opened["content"]["items"]
    assert [it["ask"] for it in items] == [it["ask"] for it in raw["content"]["items"]]
    # The parent sees what each question is for, as in a game of their own.
    assert {it["goal"] for it in items} == {STOMP}


async def test_playing_before_taking_saves_nothing(
    folder: Path, parent_client: AsyncClient, db: AsyncSession
) -> None:
    await load_bank(folder, {"a": quick("Stomps")})
    game_id = await bank_id("a")
    played = (await parent_client.get(f"/api/bank/{game_id}/round")).json()
    content = played.pop("content")
    assert played == {
        "id": game_id,
        "title": "Stomps",
        "type": "quick",
        "subject": "maths",
        "level": "easy",
        "listen": True,
        "more": False,
    }
    assert len(content["items"]) == 12
    # As a child would get it
    assert all("goal" not in it for it in content["items"])
    for table in (Game, Round, Build):
        assert await db.scalar(select(func.count()).select_from(table)) == 0


async def test_a_round_is_the_same_as_for_a_game_of_their_own(
    folder: Path, parent_client: AsyncClient
) -> None:
    await load_bank(folder, {"a": quick("Holes", HOLE, year=2), "b": quick("Roars", ROAR, year=3)})
    for slug, listen in (("a", True), ("b", False)):
        game_id = await bank_id(slug)
        ours = (await parent_client.get(f"/api/bank/{game_id}/round")).json()
        theirs = (await take(parent_client, game_id)).json()["id"]
        own = (await parent_client.get(f"/api/games/{theirs}/round")).json()
        assert own == {**ours, "id": theirs}
        assert ours["listen"] is listen


async def test_a_game_that_is_not_there(parent_client: AsyncClient) -> None:
    path = f"/api/bank/{uuid4()}"
    for reply in (
        await parent_client.get(path),
        await parent_client.get(f"{path}/round"),
        await parent_client.post(f"{path}/copy", json={"child_ids": []}),
    ):
        assert reply.status_code == 404
        assert "Games bank" in reply.json()["detail"]
    assert (await parent_client.get("/api/bank/first")).status_code == 422
