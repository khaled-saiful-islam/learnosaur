"""From what a parent asks for to a game, or to a kind reason why there's none."""

import asyncio
from collections.abc import Callable
from typing import Any
from uuid import UUID, uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.games.models import Game
from app.making import wiring
from app.making.models import Build
from app.making.parts import Failed, Goal, Made, Refused, Understood, Wish
from app.making.running import FAILED
from tests.helpers import Kid
from tests.making import stand_in as actor
from tests.making.builds import (
    BONE,
    ROAR,
    STOMP,
    Now,
    Puppet,
    UseParts,
    build,
    ended,
    left,
    made_game,
    outcome,
    reached,
    wish,
)
from tests.making.stand_in import INSTEAD, REFUSED
from tests.syllabus.dinosaur import BONES, STOMPS, TAILS

pytestmark = pytest.mark.usefixtures("dinosaur_list")
NO_GAME = {"detail": "We can't find that game."}
TYPES = ("sort", "match", "order", "spot", "quick")


async def only_build(db: AsyncSession) -> Build:
    fresh = select(Build).execution_options(populate_existing=True)
    return (await db.scalars(fresh)).one()


async def count(db: AsyncSession, table: type[Build | Game]) -> int:
    return await db.scalar(select(func.count()).select_from(table)) or 0


async def test_a_parent_gets_a_game(
    parent_client: AsyncClient, stand_in: UseParts, db: AsyncSession
) -> None:
    """Exactly what the screens are built against."""
    asked = wish(goals=[BONE, STOMP], prompt="  Dinosaur\n bones ", level="medium")
    reply = await parent_client.post("/api/builds", json=asked)
    nothing_yet = {"game_id": None, "problem": None, "instead": None}
    assert (reply.status_code, reply.json()) == (
        201,
        {"id": asked["id"], "step": "reading", **nothing_yet},
    )
    done = await ended(parent_client, asked["id"])
    game_id = done.pop("game_id")
    assert done == {"id": asked["id"], "step": "ready", "problem": None, "instead": None}

    game = (await parent_client.get(f"/api/games/{game_id}")).json()
    content = game.pop("content")
    assert game == {
        "id": game_id,
        "title": "Hop, hop, hop",
        "type": "quick",
        "subject": "maths",
        "level": "medium",
        "year": 1,
        "shared_with": [],
        "listen": True,
        "prompt": "Dinosaur bones",
        "read_first": False,  # Maths: code works out the answers.
        # In the order of the list, whatever order they were picked in.
        "goals": [
            {"code": STOMP, "words": STOMPS["words"]},
            {"code": BONE, "words": BONES["words"]},
        ],
    }
    assert [it["goal"] for it in content["items"]] == [STOMP, BONE] * 6

    stored = await only_build(db)
    assert (stored.models, stored.prompt_version, stored.tokens) == (
        ["stand-in-reader", "stand-in-writer", "stand-in-checker"],
        "read-0, make-0",
        310,
    )


@pytest.mark.parametrize("year", [1, 3])
@pytest.mark.parametrize("type_", [*TYPES, None])
async def test_every_type_of_game(
    parent_client: AsyncClient, stand_in: UseParts, type_: str | None, year: int
) -> None:
    goal = {1: STOMP, 3: ROAR}[year]
    game_id = await made_game(parent_client, type=type_, year=year, goals=[goal])
    game = (await parent_client.get(f"/api/games/{game_id}")).json()
    assert game["type"] == (type_ or "match")
    assert game["prompt"] is None


async def test_the_reader_finds_a_goal_when_they_picked_none(
    parent_client: AsyncClient, stand_in: UseParts
) -> None:
    """MAKE-13. It chooses from the list for that year, without what a game can't practise."""
    offers: list[tuple[Goal, ...]] = []

    async def read(wish: Wish, offered: tuple[Goal, ...]) -> Understood:
        offers.append(offered)
        return Understood(goals=(Goal(offered[1].code, "Other words", "Other topic"),))

    stand_in(read=read)
    game_id = await made_game(parent_client, goals=[], prompt="bones")
    game = (await parent_client.get(f"/api/games/{game_id}")).json()
    assert game["goals"] == [{"code": BONE, "words": BONES["words"]}]
    assert offers == [
        (
            Goal(STOMP, STOMPS["words"], "Tails and feet"),
            Goal(BONE, BONES["words"], "Bones"),
        )
    ]


async def test_what_they_picked_stays_picked(
    parent_client: AsyncClient, stand_in: UseParts
) -> None:
    async def read(wish: Wish, offered: tuple[Goal, ...]) -> Understood:
        return Understood(goals=offered)

    stand_in(read=read)
    game_id = await made_game(parent_client, goals=[BONE])
    game = (await parent_client.get(f"/api/games/{game_id}")).json()
    assert [it["code"] for it in game["goals"]] == [BONE]


async def test_the_page_sees_each_step(parent_client: AsyncClient, stand_in: UseParts) -> None:
    """MAKE-9. The reply doesn't wait for the game, so the parent can close the page."""
    go_on = {step: asyncio.Event() for step in ("reading", "writing", "checking")}

    async def read(wish: Wish, offered: tuple[Goal, ...]) -> Understood:
        await go_on["reading"].wait()
        return Understood(goals=offered[:1])

    async def make(wish: Wish, now: Now) -> Made | Refused | Failed:
        await go_on["writing"].wait()
        await now("checking")
        await go_on["checking"].wait()
        return await actor.make(wish, now)

    stand_in(read=read, make=make)
    asked = wish()
    assert (await parent_client.post("/api/builds", json=asked)).json()["step"] == "reading"
    for step, next_one in zip(go_on, ("writing", "checking", "ready"), strict=True):
        await reached(parent_client, asked["id"], step)
        go_on[step].set()
        await reached(parent_client, asked["id"], next_one)


async def test_asking_again_is_the_same_build(
    parent_client: AsyncClient, stand_in: UseParts, db: AsyncSession
) -> None:
    """The reply to the first time may have been lost."""
    asked = wish()
    first = await parent_client.post("/api/builds", json=asked)
    done = await ended(parent_client, asked["id"])
    again = await parent_client.post("/api/builds", json=asked)
    assert (first.status_code, again.status_code, again.json()) == (201, 200, done)
    # Only the ID counts: nothing is made for what's different now.
    other = await parent_client.post("/api/builds", json={**asked, "goals": [BONE]})
    assert (other.status_code, other.json()) == (200, done)
    assert (await count(db, Build), await count(db, Game)) == (1, 1)


async def test_asking_many_times_at_the_same_moment_is_one_build(
    parent_client: AsyncClient, stand_in: UseParts, db: AsyncSession
) -> None:
    puppet = Puppet()
    stand_in(make=puppet.make)
    asked = wish()
    replies = await asyncio.gather(
        *(parent_client.post("/api/builds", json=asked) for _ in range(8))
    )
    assert sorted(it.status_code for it in replies) == [200] * 7 + [201]
    puppet.go_on.set()
    await ended(parent_client, asked["id"])
    assert len(puppet.wishes) == 1
    assert (await count(db, Build), await count(db, Game)) == (1, 1)


async def test_another_familys_build_looks_missing(
    parent_client: AsyncClient, strangers_client: AsyncClient, stand_in: UseParts
) -> None:
    asked = wish()
    await parent_client.post("/api/builds", json=asked)
    await ended(parent_client, asked["id"])
    for reply in (
        await strangers_client.get(f"/api/builds/{asked['id']}"),
        await strangers_client.post("/api/builds", json=asked),
        await strangers_client.get(f"/api/builds/{uuid4()}"),
    ):
        assert (reply.status_code, reply.json()) == (404, NO_GAME)
    assert await left(strangers_client) == 10


async def test_two_families_with_the_same_id_at_the_same_moment(
    parent_client: AsyncClient,
    strangers_client: AsyncClient,
    stand_in: UseParts,
    db: AsyncSession,
) -> None:
    asked = wish()
    replies = await asyncio.gather(
        *(it.post("/api/builds", json=asked) for it in (parent_client, strangers_client))
    )
    assert sorted(it.status_code for it in replies) == [201, 404]
    assert await count(db, Build) == 1


async def test_a_refused_prompt(
    parent_client: AsyncClient, stand_in: UseParts, db: AsyncSession
) -> None:
    """MAKE-7. We don't keep a prompt that has no game."""
    done = await outcome(parent_client, prompt="Please refuse this")
    assert done.pop("id")
    assert done == {"step": "refused", "game_id": None, "problem": REFUSED, "instead": INSTEAD}
    stored = await only_build(db)
    assert (stored.prompt, stored.tokens) == ("", 10)
    assert await count(db, Game) == 0


@pytest.mark.parametrize(("prompt", "tokens"), [("fail", 310), ("break it", 10)])
async def test_a_build_that_fails(
    parent_client: AsyncClient,
    stand_in: UseParts,
    db: AsyncSession,
    server_log: Callable[[], str],
    prompt: str,
    tokens: int,
) -> None:
    done = await outcome(parent_client, prompt=f"Purple hats, {prompt}")
    assert done.pop("id")
    assert done == {"step": "failed", "game_id": None, "problem": FAILED, "instead": None}
    stored = await only_build(db)
    assert (stored.prompt, stored.tokens) == ("", tokens)
    assert await count(db, Game) == 0
    log = server_log()
    assert "Purple" not in log
    assert ("A build failed: RuntimeError" in log) is (prompt == "break it")


async def test_the_real_app_has_no_stand_in(parent_client: AsyncClient) -> None:
    """Whatever happens to the AI part, a parent never gets one of our samples as a new game."""
    parts = wiring.get_parts()
    assert all(it.__module__.startswith("app.") for it in (parts.read, parts.make, parts.check))


async def test_until_the_ai_part_is_there_a_build_fails_kindly(parent_client: AsyncClient) -> None:
    done = await outcome(parent_client, prompt="bones")
    assert (done["step"], done["problem"]) == ("failed", FAILED)
    assert (await parent_client.get("/api/games")).json() == []
    assert await left(parent_client) == 10


@pytest.mark.parametrize(
    ("changes", "field"),
    [
        ({"id": "x"}, "id"),
        ({"year": 0}, "year"),
        ({"year": "1"}, "year"),
        ({"subject": "magic"}, "subject"),
        ({"level": "hard"}, "level"),
        ({"type": "race"}, "type"),
        ({"goals": ["a", "b", "c", "d"]}, "goals"),
        ({"goals": [STOMP, STOMP]}, "goals"),
        ({"goals": None}, "goals"),
        ({"goals": ["1Xx.01"]}, "goals"),
        ({"goals": [STOMP, "1Xx.01"]}, "goals"),
        ({"goals": [STOMP.lower()]}, "goals"),
        ({"goals": [ROAR]}, "goals"),  # Another year's
        ({"goals": [TAILS["code"]]}, "goals"),  # A game can't practise it (CURR-8).
        ({"prompt": "a" * 601}, "prompt"),
        ({"prompt": None}, "prompt"),
        ({"prompt": 7}, "prompt"),
        ({"goals": [], "prompt": ""}, "prompt"),
        ({"goals": [], "prompt": " \n\u200b\u0000 "}, "prompt"),
        ({"child_id": "1"}, "child_id"),
    ],
)
async def test_what_makes_no_sense_is_not_built(
    parent_client: AsyncClient,
    stand_in: UseParts,
    db: AsyncSession,
    changes: dict[str, Any],
    field: str,
) -> None:
    reply = await build(parent_client, **changes)
    assert (reply.status_code, reply.json()) == (
        422,
        {"detail": "Check what you entered and try again.", "fields": [field]},
    )
    assert await count(db, Build) == 0


@pytest.mark.parametrize("name", list(wish()))
async def test_nothing_may_be_missing(parent_client: AsyncClient, name: str) -> None:
    body = {key: value for key, value in wish().items() if key != name}
    reply = await parent_client.post("/api/builds", json=body)
    assert (reply.status_code, reply.json()["fields"]) == (422, [name])


async def test_the_longest_prompt(parent_client: AsyncClient, stand_in: UseParts) -> None:
    """Some letters become two when they're spelled our way. What's too long then is refused."""
    game_id = await made_game(parent_client, goals=[], prompt="\u0958" * 300)
    game = (await parent_client.get(f"/api/games/{game_id}")).json()
    assert game["prompt"] == "\u0915\u093c" * 300
    assert (await build(parent_client, prompt="\u0958" * 301)).status_code == 422


async def test_a_subject_without_a_list(
    parent_client: AsyncClient, stand_in: UseParts, db: AsyncSession
) -> None:
    reply = await build(parent_client, subject="english", goals=[], prompt="Capital letters")
    assert (reply.status_code, reply.json()["detail"]) == (
        404,
        "The list for this subject isn't ready yet.",
    )
    assert await count(db, Build) == 0


@pytest.mark.parametrize(
    "codes", [(), ("1Xx.01",), (ROAR,), (TAILS["code"],), (STOMP, "1Xx.01")], ids=str
)
async def test_a_reader_that_names_goals_we_do_not_have(
    parent_client: AsyncClient, stand_in: UseParts, db: AsyncSession, codes: tuple[str, ...]
) -> None:
    async def read(wish: Wish, offered: tuple[Goal, ...]) -> Understood:
        return Understood(goals=tuple(Goal(code, "Words", "Topic") for code in codes))

    stand_in(read=read)
    assert (await outcome(parent_client, goals=[], prompt="bones"))["step"] == "failed"
    assert await count(db, Game) == 0


async def test_a_childs_name_never_reaches_the_reader_the_maker_or_the_database(
    parent_client: AsyncClient,
    kid: Kid,
    brother: Kid,
    stand_in: UseParts,
    db: AsyncSession,
    server_log: Callable[[], str],
) -> None:
    """SAFE-4."""
    seen: list[Wish] = []

    async def read(wish: Wish, offered: tuple[Goal, ...]) -> Understood:
        seen.append(wish)
        return Understood(goals=offered[:1])

    async def make(wish: Wish, now: Now) -> Made | Refused | Failed:
        seen.append(wish)
        return await actor.make(wish, now)

    stand_in(read=read, make=make)
    prompt = "AINA's bones, danish\u2019s eggs. A Danish pastry for Aina"
    game_id = await made_game(parent_client, goals=[], prompt=prompt)
    kept = "bones, eggs. A pastry for"
    assert [it.prompt for it in seen] == [kept, kept]
    assert (await only_build(db)).prompt == kept
    assert (await parent_client.get(f"/api/games/{game_id}")).json()["prompt"] == kept
    assert "aina" not in server_log().lower()

    only_a_name = await build(parent_client, goals=[], prompt="Aina")
    assert only_a_name.status_code == 422
    assert "take your child's name out" in only_a_name.json()["detail"]


async def test_the_build_of_a_deleted_game_is_gone_too(
    parent_client: AsyncClient, stand_in: UseParts, db: AsyncSession
) -> None:
    """A page that's still open must not send them to a game that isn't there."""
    asked = wish(prompt="Bones")
    await parent_client.post("/api/builds", json=asked)
    game_id = (await ended(parent_client, asked["id"]))["game_id"]
    assert (await parent_client.delete(f"/api/games/{game_id}")).status_code == 204
    for reply in (
        await parent_client.get(f"/api/builds/{asked['id']}"),
        await parent_client.post("/api/builds", json=asked),
    ):
        assert (reply.status_code, reply.json()) == (404, NO_GAME)
    stored = await only_build(db)
    assert (stored.id, stored.prompt, stored.game_id) == (UUID(asked["id"]), "", None)
