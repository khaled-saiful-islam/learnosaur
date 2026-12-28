"""Suggest a prompt (MAKE-3). It builds nothing."""

from typing import Any

import pytest
from httpx import AsyncClient, Response
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.making.models import Build
from app.syllabus.load import DATA, load, read_folder
from tests.making.builds import BONE, ROAR, STOMP, UseParts, build, made_game
from tests.syllabus.dinosaur import BONES, STOMPS, TAILS


async def suggest(client: AsyncClient, **changes: Any) -> Response:
    body = {"year": 1, "subject": "maths", "level": "easy", "goals": [], **changes}
    return await client.post("/api/prompts", json=body)


async def test_it_uses_the_goals_they_picked(
    parent_client: AsyncClient, dinosaur_list: None, db: AsyncSession
) -> None:
    """MAKE-12."""
    reply = await suggest(parent_client, goals=[BONE, STOMP])
    assert reply.status_code == 200
    assert reply.json() == {
        "prompt": f"Practise this: {STOMPS['words']}. And this: {BONES['words']}. "
        "Start gently, with small steps.",
        "goals": [STOMP, BONE],
    }
    assert await db.scalar(select(func.count()).select_from(Build)) == 0


async def test_it_chooses_one_they_have_no_game_for(
    parent_client: AsyncClient,
    strangers_client: AsyncClient,
    dinosaur_list: None,
    stand_in: UseParts,
) -> None:
    await made_game(strangers_client, goals=[BONE])
    await made_game(parent_client, goals=[STOMP])
    for _ in range(10):
        assert (await suggest(parent_client)).json()["goals"] == [BONE]
    await made_game(parent_client, goals=[BONE])
    # They have them all, so any will do.
    assert (await suggest(parent_client)).json()["goals"][0] in {STOMP, BONE}


async def test_each_level_asks_for_something_else(
    parent_client: AsyncClient, dinosaur_list: None
) -> None:
    prompts = {
        (await suggest(parent_client, goals=[STOMP], level=it)).json()["prompt"]
        for it in ("easy", "medium", "advanced")
    }
    assert len(prompts) == 3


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
    parent_client: AsyncClient, dinosaur_list: None, changes: dict[str, Any], field: str
) -> None:
    reply = await suggest(parent_client, **changes)
    assert (reply.status_code, reply.json()["fields"]) == (422, [field])


async def test_a_subject_without_a_list(parent_client: AsyncClient) -> None:
    assert (await suggest(parent_client)).status_code == 404


async def test_every_goal_of_the_real_list_fits_and_can_be_built(
    parent_client: AsyncClient, stand_in: UseParts, db: AsyncSession
) -> None:
    """Three of the longest together, for each year. A suggestion that's refused helps nobody."""
    await load(db, DATA)
    [file] = [it for it in read_folder(DATA).values() if it.subject == "maths"]
    for year in range(1, 7):
        goals = [it for _, _, it in file.objectives() if year in it.years and it.practice == "game"]
        longest = sorted(goals, key=lambda it: -len(it.words))[:3]
        reply = await suggest(parent_client, year=year, goals=[it.code for it in longest])
        assert len(reply.json()["prompt"]) <= 300
        started = await build(parent_client, year=year, **reply.json())
        assert started.status_code == 201, started.text
