"""The results of the questions that were asked, and not of all (GAME-6, D-32).

A question may be deleted while a child plays. That never costs them their stars.
"""

from collections.abc import Callable
from typing import Any
from uuid import UUID, uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.games.models import Game, Round
from app.progress.models import GoalPlay
from app.syllabus.models import Objective
from tests.helpers import (
    Family,
    Kid,
    finish,
    my_games,
    new_game,
    sample,
    share,
    start,
    tries_for,
)

SPRINT, TWINS, NESTS = "Meadow sprint", "Times table twins", "Rounding nests"
TIMES_TABLES = "3Ni.07"


def items_in(game: dict[str, Any]) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = game["content"].get("items") or game["content"]["pairs"]
    return items


async def begin(client: AsyncClient, game: str) -> tuple[str, list[str]]:
    """Start a round. Returns its ID, and the questions it asks."""
    round_id = str(uuid4())
    reply = await start(client, game, round_id)
    assert reply.status_code == 201, reply.text
    return round_id, [it["id"] for it in items_in(reply.json())]


async def without(db: AsyncSession, game: str, *gone: str) -> None:
    """These questions are deleted."""
    stored = (await db.scalars(select(Game).where(Game.id == UUID(game)))).one()
    key = "pairs" if stored.content["type"] == "match" else "items"
    left = [it for it in stored.content[key] if it["id"] not in gone]
    await db.execute(
        update(Game).where(Game.id == UUID(game)).values(content={**stored.content, key: left})
    )
    await db.commit()


@pytest.fixture
async def sprint(parent_client: AsyncClient, parent: Family, kid: Kid) -> str:
    """24 questions, and some of them have a goal."""
    game = await new_game(parent, SPRINT)
    await share(parent_client, game, kid)
    return game


async def result_of(db: AsyncSession, round_id: str) -> tuple[Any, ...]:
    played = (await db.scalars(select(Round).where(Round.id == UUID(round_id)))).one()
    return played.first_time_right, played.items, played.stars


async def test_the_twelve_that_were_asked_are_the_whole_result(
    kids_client: AsyncClient, sprint: str, db: AsyncSession
) -> None:
    round_id, asked = await begin(kids_client, sprint)
    assert len(asked) == 12
    tries = {**dict.fromkeys(asked, 1), asked[0]: 2}
    assert (await finish(kids_client, round_id, tries)).json() == {"stars": 2, "best_stars": 2}
    assert await result_of(db, round_id) == (11, 12, 2)


async def test_another_round_asks_other_questions(kids_client: AsyncClient, sprint: str) -> None:
    rounds = [set((await begin(kids_client, sprint))[1]) for _ in range(6)]
    assert len(set.union(*rounds)) > 12


async def test_a_game_with_twelve_has_no_others(
    parent_client: AsyncClient, kids_client: AsyncClient, parent: Family, kid: Kid
) -> None:
    game = await new_game(parent, "Find the slip")
    await share(parent_client, game, kid)
    started = (await start(kids_client, game)).json()
    assert started["more"] is False
    assert len(items_in(started)) == 12


async def test_only_what_was_asked_counts_for_a_goal(
    kids_client: AsyncClient, sprint: str, db: AsyncSession
) -> None:
    """CURR-7. The other questions of this goal weren't there, so they weren't wrong either."""
    goal_of = {it["id"]: it.get("goal") for it in items_in(sample(SPRINT).model_dump(mode="json"))}
    round_id, asked = await begin(kids_client, sprint)
    theirs = [it for it in asked if goal_of[it] == TIMES_TABLES]
    await finish(kids_client, round_id, {**dict.fromkeys(asked, 1), theirs[0]: 3})
    found = await db.execute(
        select(Objective.code, GoalPlay.got_right, GoalPlay.asked).join(
            Objective, Objective.id == GoalPlay.objective_id
        )
    )
    counts = {code: (right, count) for code, right, count in found}
    assert counts[TIMES_TABLES] == (len(theirs) - 1, len(theirs))
    assert counts.keys() == {goal_of[it] for it in asked if goal_of[it]}
    assert counts.keys() == {goal for goal in goal_of.values() if goal}


@pytest.mark.parametrize("title", [SPRINT, NESTS])
async def test_a_question_that_was_deleted_meanwhile_costs_nothing(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    parent: Family,
    kid: Kid,
    db: AsyncSession,
    title: str,
    server_log: Callable[[], str],
) -> None:
    game_id = await new_game(parent, title)
    await share(parent_client, game_id, kid)
    round_id, asked = await begin(kids_client, game_id)
    await without(db, game_id, asked[0], asked[5])
    # Of the two that are gone, one took a second try.
    tries = {**dict.fromkeys(asked, 1), asked[0]: 2}
    reply = await finish(kids_client, round_id, tries)
    assert (reply.status_code, reply.json()) == (200, {"stars": 3, "best_stars": 3})
    assert await result_of(db, round_id) == (10, 10, 3)
    assert "2 answers" in server_log()


async def test_a_right_answer_that_is_deleted_does_not_take_a_star_away(
    kids_client: AsyncClient, sprint: str, db: AsyncSession
) -> None:
    """They saw two stars: 8 of 12. Of the 9 that are left, 5 are right, and that alone is one."""
    round_id, asked = await begin(kids_client, sprint)
    tries = {it: 2 if number < 4 else 1 for number, it in enumerate(asked)}
    await without(db, sprint, *asked[4:7])
    assert (await finish(kids_client, round_id, tries)).json()["stars"] == 2
    assert await result_of(db, round_id) == (5, 9, 2)


async def test_nearly_all_of_them_may_be_gone_but_not_every_one(
    kids_client: AsyncClient, sprint: str, db: AsyncSession
) -> None:
    round_id, asked = await begin(kids_client, sprint)
    await without(db, sprint, *asked[1:])
    assert (await finish(kids_client, round_id, dict.fromkeys(asked[1:], 1))).status_code == 422
    reply = await finish(kids_client, round_id, dict.fromkeys(asked, 1))
    assert (reply.status_code, reply.json()["stars"]) == (200, 3)
    assert await result_of(db, round_id) == (1, 1, 3)


async def test_a_deleted_question_in_a_short_game(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    parent: Family,
    kid: Kid,
    db: AsyncSession,
) -> None:
    """Every question of it was asked, so there's one answer more than it has now."""
    game = await new_game(parent, "Number line-up")
    await share(parent_client, game, kid)
    round_id, asked = await begin(kids_client, game)
    assert len(asked) == 10
    await without(db, game, asked[3])
    assert (await finish(kids_client, round_id, dict.fromkeys(asked, 1))).status_code == 200
    assert await result_of(db, round_id) == (9, 9, 3)


@pytest.mark.parametrize("title", [SPRINT, TWINS, NESTS])
async def test_a_result_from_before_has_every_question(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    parent: Family,
    kid: Kid,
    db: AsyncSession,
    title: str,
) -> None:
    """A tablet that was offline can send one after a month, from when all of them were asked."""
    game = await new_game(parent, title)
    await share(parent_client, game, kid)
    round_id, _ = await begin(kids_client, game)
    everything = tries_for(title, wrong=1)
    assert (await finish(kids_client, round_id, everything)).json()["stars"] == 2
    assert await result_of(db, round_id) == (len(everything) - 1, len(everything), 2)


async def test_the_questions_of_the_last_round_may_be_sent_for_this_one(
    kids_client: AsyncClient, sprint: str
) -> None:
    """They tapped "Play again" without internet, so they played the same twelve again."""
    _, asked = await begin(kids_client, sprint)
    round_id, others = await begin(kids_client, sprint)
    assert set(asked) != set(others)
    assert (await finish(kids_client, round_id, dict.fromkeys(asked, 1))).status_code == 200
    assert [it["best_stars"] for it in await my_games(kids_client)] == [3]


async def test_the_log_does_not_repeat_what_was_sent(
    kids_client: AsyncClient, sprint: str, server_log: Callable[[], str]
) -> None:
    round_id, asked = await begin(kids_client, sprint)
    await finish(kids_client, round_id, {**dict.fromkeys(asked, 1), "purple-hats": 1})
    said = server_log()
    assert "1 answer" in said
    assert "purple-hats" not in said


async def test_a_parents_own_try_asks_what_a_child_gets(
    parent_client: AsyncClient, sprint: str, db: AsyncSession
) -> None:
    """SHARE-1. Nothing is saved, so there's no round to pick from: each time it's another one."""
    seen: set[str] = set()
    for _ in range(6):
        reply = await parent_client.get(f"/api/games/{sprint}/round")
        assert reply.status_code == 200
        game = reply.json()
        asked = items_in(game)
        assert len(asked) == 12
        assert not any("goal" in it for it in asked)
        seen |= {it["id"] for it in asked}
        assert {name: it for name, it in game.items() if name != "content"} == {
            "id": sprint,
            "title": SPRINT,
            "type": "quick",
            "subject": "maths",
            "level": "medium",
            "listen": False,
            "more": True,
        }
    assert len(seen) > 12
    assert (await db.scalars(select(Round))).all() == []


async def test_a_parent_hears_a_game_for_year_1(parent_client: AsyncClient, parent: Family) -> None:
    game = await new_game(parent, "One more egg")
    assert (await parent_client.get(f"/api/games/{game}/round")).json()["listen"] is True


async def test_a_parents_page_still_has_all_questions(
    parent_client: AsyncClient, sprint: str
) -> None:
    assert len(items_in((await parent_client.get(f"/api/games/{sprint}")).json())) == 24
