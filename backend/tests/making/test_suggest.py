"""Suggest an idea (MAKE-3). It builds nothing."""

import asyncio
from collections.abc import Sequence
from typing import Any

import pytest
from httpx import AsyncClient, Response
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.games.models import Game
from app.making import limits
from app.making.models import Build
from app.making.parts import IdeaWish, Thought, Used
from app.making.prompt import MOST_LETTERS
from app.making.spending import spend
from app.syllabus.load import DATA, load, read_folder
from tests.conftest import Clock
from tests.helpers import PASSWORD, Family, new_kid, sign_in
from tests.making.builds import BONE, ROAR, STOMP, UseParts, build, left, made_game
from tests.syllabus.dinosaur import BONES, STOMPS, TAILS

IDEA = "An idea that AI wrote."
WITH_A_NAME = "Nobody expected this from Aina"
USED = Used(models=("stand-in",), prompt_version="0123456789ab", tokens=900)


class Thinker:
    """Has this idea each time, and remembers what it was asked."""

    def __init__(self, idea: str | None = IDEA, used: Used = USED) -> None:
        self.asked: list[tuple[IdeaWish, tuple[str, ...]]] = []
        self._thought = Thought(idea, used)

    async def __call__(self, wish: IdeaWish, nicknames: Sequence[str]) -> Thought:
        self.asked.append((wish, tuple(nicknames)))
        return self._thought


@pytest.fixture
def ai(stand_in: UseParts) -> Thinker:
    thinker = Thinker()
    stand_in(think=thinker)
    return thinker


async def ask(client: AsyncClient, **changes: Any) -> Response:
    body = {"year": 1, "subject": "maths", "level": "easy", "goals": [], **changes}
    return await client.post("/api/prompts", json=body)


async def idea(client: AsyncClient, **changes: Any) -> str:
    reply = await ask(client, **changes)
    assert reply.status_code == 200, reply.text
    return str(reply.json()["prompt"])


async def test_ai_writes_it_for_the_goals_they_picked(
    parent_client: AsyncClient, dinosaur_list: None, ai: Thinker, db: AsyncSession
) -> None:
    """MAKE-12."""
    await new_kid(parent_client)
    reply = await ask(parent_client, goals=[BONE, STOMP])
    assert reply.status_code == 200
    assert reply.json() == {"prompt": IDEA, "goals": [STOMP, BONE]}
    [(wish, nicknames)] = ai.asked
    assert (wish.year, wish.subject, wish.level) == (1, "maths", "easy")
    assert [it.words for it in wish.goals] == [STOMPS["words"], BONES["words"]]
    assert len(wish.kinds) == 5
    # Only to look whether it's in the idea by accident. `test_think.py` sees that it isn't sent.
    assert nicknames == ("Aina",)
    assert await db.scalar(select(func.count()).select_from(Game)) == 0


async def test_it_chooses_one_they_have_no_game_for(
    parent_client: AsyncClient,
    strangers_client: AsyncClient,
    dinosaur_list: None,
    stand_in: UseParts,
) -> None:
    await made_game(strangers_client, goals=[BONE])
    await made_game(parent_client, goals=[STOMP])
    for _ in range(10):
        assert (await ask(parent_client)).json()["goals"] == [BONE]
    await made_game(parent_client, goals=[BONE])
    # They have them all, so any will do.
    assert (await ask(parent_client)).json()["goals"][0] in {STOMP, BONE}


async def test_each_time_ai_gets_another_spark(
    parent_client: AsyncClient, dinosaur_list: None, ai: Thinker
) -> None:
    for _ in range(12):
        await idea(parent_client)
    assert len({wish.spark.setting for wish, _ in ai.asked}) == 12


async def test_without_ai_code_writes_a_detailed_one(
    parent_client: AsyncClient, dinosaur_list: None, db: AsyncSession
) -> None:
    """There's no key in the tests, so AI is silent. It cost nothing, and it's in no book."""
    ideas = {await idea(parent_client, goals=[STOMP]) for _ in range(10)}
    assert len(ideas) == 10
    for it in ideas:
        assert STOMPS["words"] in it
        assert 150 < len(it) <= MOST_LETTERS
    assert await db.scalar(select(func.count()).select_from(Build)) == 0


async def breaks(*_: object) -> Thought:
    spend("stand-in", 70)
    raise RuntimeError(WITH_A_NAME)


async def hangs(*_: object) -> Thought:
    await asyncio.Event().wait()
    raise AssertionError


@pytest.mark.parametrize("think", [Thinker(None), breaks, hangs])
async def test_the_parent_never_hears_that_ai_had_a_problem(
    parent_client: AsyncClient,
    dinosaur_list: None,
    stand_in: UseParts,
    monkeypatch: pytest.MonkeyPatch,
    think: Any,
) -> None:
    assert limits.AN_IDEA_TAKES_AT_MOST.total_seconds() == 15
    monkeypatch.setattr(limits, "AN_IDEA_TAKES_AT_MOST", limits.AN_IDEA_TAKES_AT_MOST / 100)
    stand_in(think=think)
    assert STOMPS["words"] in await idea(parent_client, goals=[STOMP])


async def test_what_broke_is_in_our_log_without_anyones_name(
    parent_client: AsyncClient, dinosaur_list: None, stand_in: UseParts, server_log: Any
) -> None:
    stand_in(think=breaks)
    await idea(parent_client)
    log = server_log()
    assert "RuntimeError" in log
    assert WITH_A_NAME not in log


async def books(db: AsyncSession) -> list[tuple[list[str], int, str]]:
    db.expire_all()
    rows = await db.scalars(select(Build).order_by(Build.created_at))
    return [(it.models, it.tokens, it.prompt_version) for it in rows]


async def test_it_counts_in_the_same_books_as_a_game(
    parent_client: AsyncClient, dinosaur_list: None, stand_in: UseParts, db: AsyncSession
) -> None:
    for think in (Thinker(), Thinker(None, Used(("stand-in",), "0123456789ab", 1700)), breaks):
        stand_in(think=think)
        await idea(parent_client)
    assert await books(db) == [
        (["stand-in"], 900, "idea-0123456789ab"),
        # Twice no good, and paid for all the same
        (["stand-in"], 1700, "idea-0123456789ab"),
        (["stand-in"], 70, "idea-"),
    ]


async def test_an_idea_takes_none_of_the_ten_games_or_thirty_tries(
    parent_client: AsyncClient, dinosaur_list: None, ai: Thinker, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(limits, "TRIES_AT_ONCE", 3)
    for _ in range(5):
        assert await idea(parent_client) == IDEA
    assert (await parent_client.get("/api/builds/left")).json() == {"left": 3, "next_at": None}
    await made_game(parent_client)
    assert await left(parent_client) == 2


async def test_thirty_ideas_a_day_come_from_ai_and_the_rest_from_code(
    parent_client: AsyncClient,
    strangers_client: AsyncClient,
    parent: Family,
    other_parent: Family,
    dinosaur_list: None,
    ai: Thinker,
    clock: Clock,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    assert (limits.IDEAS_AT_ONCE, limits.AN_IDEA_COMES_BACK_AFTER.total_seconds()) == (30, 86_400)
    monkeypatch.setattr(limits, "IDEAS_AT_ONCE", 3)
    await made_game(parent_client)  # A game isn't an idea.
    for _ in range(3):
        assert await idea(parent_client) == IDEA
        clock.move(minutes=10)
    assert await idea(parent_client, goals=[STOMP]) != IDEA
    assert len(ai.asked) == 3
    await sign_in(strangers_client, other_parent)
    assert await idea(strangers_client) == IDEA
    clock.move(hours=23, minutes=31)
    await sign_in(parent_client, parent)
    assert await idea(parent_client) == IDEA
    assert await idea(parent_client) != IDEA


async def test_many_taps_at_the_same_moment(
    parent_client: AsyncClient,
    dinosaur_list: None,
    ai: Thinker,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(limits, "IDEAS_AT_ONCE", 3)
    ideas = await asyncio.gather(*(idea(parent_client) for _ in range(8)))
    assert ideas.count(IDEA) == len(ai.asked) == 3


async def test_a_family_that_goes_meanwhile(
    parent_client: AsyncClient, dinosaur_list: None, stand_in: UseParts, db: AsyncSession
) -> None:
    async def slow(*_: object) -> Thought:
        gone = await parent_client.request("DELETE", "/api/account", json={"password": PASSWORD})
        assert gone.status_code == 204
        return Thought(IDEA, USED)

    stand_in(think=slow)
    assert (await ask(parent_client)).status_code == 200
    assert await books(db) == []


@pytest.mark.parametrize(
    ("changes", "field"),
    [
        ({"year": 7}, "year"),
        ({"level": None}, "level"),
        ({"goals": [ROAR]}, "goals"),
        ({"goals": [TAILS["code"]]}, "goals"),
        ({"goals": [STOMP, STOMP]}, "goals"),
        ({"prompt": "Bones"}, "prompt"),
    ],
)
async def test_what_makes_no_sense(
    parent_client: AsyncClient,
    dinosaur_list: None,
    ai: Thinker,
    changes: dict[str, Any],
    field: str,
) -> None:
    reply = await ask(parent_client, **changes)
    assert (reply.status_code, reply.json()["fields"]) == (422, [field])
    assert ai.asked == []


async def test_a_subject_without_a_list(parent_client: AsyncClient, ai: Thinker) -> None:
    assert (await ask(parent_client)).status_code == 404
    assert ai.asked == []


async def test_every_goal_of_the_real_list_fits_and_can_be_built(
    parent_client: AsyncClient, stand_in: UseParts, db: AsyncSession
) -> None:
    """Three of the longest together, for each year. A suggestion that's refused helps nobody."""
    stand_in(think=Thinker(None))
    await load(db, DATA)
    [file] = [it for it in read_folder(DATA).values() if it.subject == "maths"]
    for year in range(1, 7):
        goals = [it for _, _, it in file.objectives() if year in it.years and it.practice == "game"]
        longest = sorted(goals, key=lambda it: -len(it.words))[:3]
        reply = await ask(parent_client, year=year, goals=[it.code for it in longest])
        assert len(reply.json()["prompt"]) <= MOST_LETTERS
        started = await build(parent_client, year=year, **reply.json())
        assert started.status_code == 201, started.text
