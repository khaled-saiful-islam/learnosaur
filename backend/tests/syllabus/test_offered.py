"""Which subjects a parent can choose, and what the server says about the others.

One line in a subject's file decides it. A page that hides a subject isn't enough: there are old
links, and anyone can call the API.
"""

from pathlib import Path
from typing import Any

import pytest
from httpx import AsyncClient, Response
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.making.models import Build
from app.making.running import FAILED
from tests.helpers import Kid, enter, finish, hand_over, my_games, play, share, start, tries_for
from tests.making.builds import BONE, STOMP, Puppet, UseParts, build, ended, left, made_game
from tests.making.test_changing import change
from tests.syllabus.dinosaur import BONES, STOMPS, Raw, load_files, small, syllabus

NO_LIST = {"detail": "The list for this subject isn't ready yet."}
CLOSED = {
    "detail": "You can't change questions in this subject just now. The game itself still works."
}
QUICK = "Hop, hop, hop"  # What the stand-in makes of a quick game for Year 1


def science(offered: bool) -> Raw:
    """The same file each time, with only that one line changed."""
    return small(STOMPS, BONES, subject="science", offered=offered)


async def offered(client: AsyncClient) -> Any:
    """The subjects. What each of them has is in `tests/making/test_kinds.py`."""
    reply = await client.get("/api/syllabus")
    assert reply.status_code == 200, reply.text
    assert list(reply.json()["kinds"]) == reply.json()["subjects"]
    return reply.json()["subjects"]


async def suggest(client: AsyncClient, **changes: Any) -> Response:
    body = {"year": 1, "subject": "science", "level": "easy", "goals": [], **changes}
    return await client.post("/api/prompts", json=body)


async def progress(client: AsyncClient, kid: Kid) -> Response:
    return await client.get(f"/api/children/{kid.id}/progress", params={"subject": "science"})


@pytest.fixture
async def science_game(
    tmp_path: Path, parent_client: AsyncClient, kid: Kid, stand_in: UseParts
) -> str:
    """Made and shared while Science was offered. Now it isn't any more."""
    await load_files(tmp_path, dino=syllabus(), science=science(True))
    game = await made_game(parent_client, subject="science")
    await share(parent_client, game, kid)
    await load_files(tmp_path, science=science(False))
    return game


async def test_the_offered_subjects_in_the_order_of_the_app(
    tmp_path: Path, parent_client: AsyncClient
) -> None:
    assert await offered(parent_client) == []
    others = {it: small(BONES, subject=it) for it in ("computing", "english", "science")}
    trial = small(BONES, subject="humanities", offered=False)
    stones = small(BONES, subject="stones", offered=False)
    await load_files(tmp_path, a_trial=trial, b_stones=stones, **others, maths=syllabus())
    assert await offered(parent_client) == ["maths", "english", "science", "computing"]


@pytest.mark.parametrize("person", ["guest", "device", "child"])
async def test_nobody_else_is_told(parent_client: AsyncClient, kid: Kid, person: str) -> None:
    if person == "guest":
        parent_client.cookies.clear()
    else:
        await hand_over(parent_client)
    if person == "child":
        await enter(parent_client, kid)
    reply = await parent_client.get("/api/syllabus")
    assert reply.status_code == (401 if person == "guest" else 403)
    assert "subjects" not in reply.text


async def test_its_file_alone_turns_a_subject_on_and_off(
    tmp_path: Path, parent_client: AsyncClient, kid: Kid, stand_in: UseParts
) -> None:
    where = "/api/syllabus/science?year=1"
    await load_files(tmp_path, dino=syllabus(), science=science(False))
    for is_on in (False, True, False, True):
        await load_files(tmp_path, science=science(is_on))
        subjects = ["maths", "science"] if is_on else ["maths"]
        assert await offered(parent_client) == subjects
        replies = [
            await parent_client.get(where),
            await progress(parent_client, kid),
            await suggest(parent_client),
            await build(parent_client, subject="science"),
        ]
        expected = [200, 200, 200, 201] if is_on else [404] * 4
        assert [it.status_code for it in replies] == expected


@pytest.mark.parametrize("has_file", [True, False])
@pytest.mark.parametrize("goals", [[], [STOMP], ["1Xx.01"]])
async def test_a_closed_subject_is_refused_in_words(
    tmp_path: Path,
    parent_client: AsyncClient,
    kid: Kid,
    stand_in: UseParts,
    db: AsyncSession,
    has_file: bool,
    goals: list[str],
) -> None:
    """Whatever they ask, and whether or not we're trying a list. Nothing is counted either."""
    files = {"science": science(False)} if has_file else {}
    await load_files(tmp_path, dino=syllabus(), **files)
    for year in range(1, 7):
        wish = {"subject": "science", "year": year, "goals": goals}
        for reply in (
            await parent_client.get("/api/syllabus/science", params={"year": year}),
            await progress(parent_client, kid),
            await suggest(parent_client, **wish),
            await build(parent_client, **wish, prompt="Bones"),
        ):
            assert (reply.status_code, reply.json()) == (404, NO_LIST)
    assert await db.scalar(select(func.count()).select_from(Build)) == 0
    assert await left(parent_client) == 10


async def test_another_family_still_learns_nothing(
    science_game: str, strangers_client: AsyncClient, kid: Kid
) -> None:
    theirs = await progress(strangers_client, kid)
    assert (theirs.status_code, theirs.json()) == (404, {"detail": "We can't find that child."})
    body = {"ask": "1 + 1", "instead_of": {}}
    theirs = await strangers_client.put(f"/api/games/{science_game}/items/i1", json=body)
    assert (theirs.status_code, theirs.json()) == (404, {"detail": "We can't find that game."})


async def test_a_game_that_is_there_already_still_works(
    science_game: str, parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid, brother: Kid
) -> None:
    """A child must not lose a game because we take a list back."""
    where = f"/api/games/{science_game}"
    opened = await parent_client.get(where)
    assert opened.status_code == 200
    assert (opened.json()["subject"], opened.json()["shared_with"]) == ("science", [kid.id])
    assert opened.json()["goals"] == [{"code": STOMP, "words": STOMPS["words"]}]
    [listed] = (await parent_client.get("/api/games")).json()
    assert listed["id"] == science_game
    assert (await share(parent_client, science_game, kid, brother)).status_code == 200

    assert [it["id"] for it in await my_games(kids_client)] == [science_game]
    reply = await play(kids_client, science_game, QUICK)
    assert (reply.status_code, reply.json()["stars"]) == (200, 3)
    assert (await parent_client.delete(where)).status_code == 204


async def test_its_questions_stay_as_they_are(
    science_game: str, parent_client: AsyncClient, stand_in: UseParts
) -> None:
    """A change needs AI, and that's only for subjects we've tried."""
    asked: list[object] = []

    async def check(changed: object) -> None:
        asked.append(changed)

    stand_in(check=check)
    before = (await parent_client.get(f"/api/games/{science_game}")).json()
    reply = await change(parent_client, science_game, why="Another reason.")
    assert (reply.status_code, reply.json()) == (404, CLOSED)
    assert (await parent_client.get(f"/api/games/{science_game}")).json() == before
    assert asked == []


async def test_what_was_played_meanwhile_is_there_when_it_comes_back(
    tmp_path: Path,
    science_game: str,
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    kid: Kid,
) -> None:
    await play(kids_client, science_game, QUICK, wrong=2)
    assert (await progress(parent_client, kid)).json() == NO_LIST
    await load_files(tmp_path, science=science(True))
    [goal] = (await progress(parent_client, kid)).json()["goals"]
    assert (goal["code"], goal["right"], goal["asked"]) == (STOMP, 18, 20)


async def test_a_round_that_was_going_on_can_be_finished(
    tmp_path: Path, parent_client: AsyncClient, kids_client: AsyncClient, science_game: str
) -> None:
    round_id = "6f1d0c0e-3b0a-4c39-9d55-0d1f6d3c8a11"
    await load_files(tmp_path, science=science(True))
    assert (await start(kids_client, science_game, round_id)).status_code == 201
    await load_files(tmp_path, science=science(False))
    assert (await finish(kids_client, round_id, tries_for(QUICK))).status_code == 200


async def test_a_game_that_was_being_made_ends_kindly(
    tmp_path: Path, parent_client: AsyncClient, stand_in: UseParts
) -> None:
    """Another server can start with the new files while this one is still making a game."""
    await load_files(tmp_path, dino=syllabus(), science=science(True))
    puppet = Puppet()
    stand_in(make=puppet.make)
    asked = (await build(parent_client, subject="science", goals=[BONE])).json()
    await puppet.here.wait()
    await load_files(tmp_path, science=science(False))
    puppet.go_on.set()
    it = await ended(parent_client, asked["id"])
    assert (it["step"], it["problem"], it["game_id"]) == ("failed", FAILED, None)
    assert await left(parent_client) == 10
