"""A goal can be for a group of years, such as Years 1 to 3. The game still fits the child's own."""

import json
from pathlib import Path
from typing import Any

import pytest
from httpx import AsyncClient

from app.making.ilmu import Answer
from app.making.parts import Failed, Made, Refused, Wish
from app.making.read import PromptReader
from tests.making import stand_in as actor
from tests.making.builds import Now, UseParts, build, outcome
from tests.syllabus.dinosaur import HERDS, NESTS, load_files, small

HUMANITIES = "/api/syllabus/humanities"
HERD, NEST = HERDS["code"], NESTS["code"]


@pytest.fixture(autouse=True)
async def two_groups(tmp_path: Path) -> None:
    await load_files(tmp_path, dino=small(HERDS, NESTS, subject="humanities"))


@pytest.mark.parametrize(
    ("year", "code"), [(1, HERD), (2, HERD), (3, HERD), (4, NEST), (5, NEST), (6, NEST)]
)
async def test_a_group_shows_for_each_of_its_years(
    parent_client: AsyncClient, year: int, code: str
) -> None:
    body = (await parent_client.get(HUMANITIES, params={"year": year})).json()
    assert body["year"] == year
    [area] = body["areas"]
    [topic] = area["topics"]
    assert [it["code"] for it in topic["objectives"]] == [code]


@pytest.mark.parametrize(("year", "age"), [(1, "5 to 6"), (3, "7 to 8")])
async def test_the_ai_is_told_the_childs_own_year(
    parent_client: AsyncClient, stand_in: UseParts, year: int, age: str
) -> None:
    """The same goal for a younger and an older child. Nothing says that they share it."""
    told: list[dict[str, Any]] = []
    wishes: list[Wish] = []

    async def ask(
        model: str, system: str, user: str, *, most_tokens: int, patience: float
    ) -> Answer:
        told.append(json.loads(user))
        return Answer({"verdict": "fine", "goals": [HERD]}, 70)

    async def make(wish: Wish, now: Now) -> Made | Refused | Failed:
        wishes.append(wish)
        return await actor.make(wish, now)

    stand_in(read=PromptReader(ask), make=make)
    herds = {"subject": "humanities", "year": year, "goals": [], "prompt": "Herds"}
    ended = await outcome(parent_client, **herds)
    assert ended["step"] == "ready", ended

    goals = {HERD: f"Tails and feet: {HERDS['words']}"}
    about = {"year": year, "age": age, "subject": "Humanities", "goals": goals}
    assert [{name: it[name] for name in about} for it in told] == [about] * 2
    [asked] = wishes
    assert (asked.year, [goal.code for goal in asked.goals]) == (year, [HERD])
    game = (await parent_client.get(f"/api/games/{ended['game_id']}")).json()
    assert (game["year"], game["goals"]) == (year, [{"code": HERD, "words": HERDS["words"]}])


async def test_a_goal_of_the_other_group_is_refused(
    parent_client: AsyncClient, stand_in: UseParts
) -> None:
    older = {"subject": "humanities", "year": 3, "goals": [NEST]}
    for reply in (
        await build(parent_client, **older),
        await parent_client.post("/api/prompts", json={**older, "level": "easy"}),
    ):
        assert (reply.status_code, reply.json()["fields"]) == (422, ["goals"])
