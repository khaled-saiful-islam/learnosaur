"""What the AI part gives us is checked once more before it becomes a family's game."""

from collections.abc import Callable
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.games.content import questions
from app.games.models import Game, GameGoal
from app.making.models import Build
from app.making.parts import Goal, Made, Used, Wish
from tests.making import stand_in as actor
from tests.making.builds import ROAR, STOMP, Now, UseParts, outcome
from tests.syllabus.dinosaur import TAILS

pytestmark = pytest.mark.usefixtures("dinosaur_list")

GOAL = Goal(STOMP, "Words", "Topic")
_, SORTING = actor.sample_for(Wish(1, "maths", "easy", "sort", (GOAL,), ""))


def shorter(made: Made) -> Made:
    items = questions(made.content)[:19]
    return Made(made.title, made.content.model_copy(update={"items": items}), made.used)


def first(**changes: Any) -> Callable[[Made], Made]:
    """The same game, with something else in its first question."""

    def spoil(made: Made) -> Made:
        one, *rest = questions(made.content)
        items = (one.model_copy(update=changes), *rest)
        return Made(made.title, made.content.model_copy(update={"items": items}), made.used)

    return spoil


@pytest.mark.parametrize(
    "spoil",
    [
        pytest.param(first(goal=None), id="a question without a goal"),
        pytest.param(first(goal="1Xx.01"), id="a goal that isn't in the list"),
        pytest.param(first(goal=ROAR), id="another year's goal"),
        pytest.param(first(goal=TAILS["code"]), id="a goal for doing together"),
        pytest.param(first(answer=9), id="an answer that isn't there"),
        pytest.param(first(ask="1\u200b + 2"), id="something nobody can see"),
        pytest.param(shorter, id="too few questions"),
        pytest.param(lambda it: Made(" ", it.content, it.used), id="no title"),
        pytest.param(lambda it: Made("a" * 81, it.content, it.used), id="a title that's too long"),
        pytest.param(lambda it: Made("Hop\u200b", it.content, it.used), id="a hidden character"),
        pytest.param(lambda it: Made(it.title, SORTING, it.used), id="another type"),
    ],
)
async def test_a_game_that_does_not_fit_never_reaches_a_parent(
    parent_client: AsyncClient,
    stand_in: UseParts,
    db: AsyncSession,
    spoil: Callable[[Made], Made],
) -> None:
    async def make(wish: Wish, now: Now) -> Made:
        made = await actor.make(wish, now)
        assert isinstance(made, Made)
        return spoil(made)

    stand_in(make=make)
    done = await outcome(parent_client)
    assert (done["step"], done["game_id"]) == ("failed", None)
    for table in (Game, GameGoal):
        assert await db.scalar(select(func.count()).select_from(table)) == 0
    # What it cost is still written down.
    assert await db.scalar(select(Build.tokens)) == 310


async def test_older_children_need_more_questions(
    parent_client: AsyncClient, stand_in: UseParts
) -> None:
    """GAME-6. Twenty quick ones are enough in Year 1, and not in Year 3."""

    async def make(wish: Wish, now: Now) -> Made:
        _, content = actor.sample_for(Wish(1, "maths", "easy", "quick", wish.goals, ""))
        return Made("Hop", content, Used())

    stand_in(make=make)
    assert (await outcome(parent_client))["step"] == "ready"
    assert (await outcome(parent_client, year=3, goals=[ROAR]))["step"] == "failed"
