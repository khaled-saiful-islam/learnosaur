"""What a parent sees of how it's going (CURR-7), and what's kept for it."""

import asyncio
from collections.abc import Sequence
from datetime import datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

import pytest
from httpx import AsyncClient, Response
from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.children.models import Child
from app.games.content import questions
from app.progress.models import GoalPlay
from app.progress.states import Play
from app.syllabus.models import Objective, SyllabusEdition
from tests.conftest import Clock
from tests.helpers import (
    PASSWORD,
    Family,
    Kid,
    finish,
    finish_first,
    new_game,
    play,
    sample,
    share,
    start,
    tries_for,
)

TWINS, SPRINT = "Times table twins", "Meadow sprint"
TIMES_TABLES = "3Ni.07"
NOTHING: dict[str, Any] = {"goals": []}


async def progress(client: AsyncClient, kid: Kid, subject: str = "maths") -> Any:
    reply = await client.get(f"/api/children/{kid.id}/progress", params={"subject": subject})
    assert reply.status_code == 200, reply.text
    return reply.json()


async def one_goal(client: AsyncClient, kid: Kid) -> dict[str, Any]:
    [goal] = (await progress(client, kid))["goals"]
    assert isinstance(goal, dict)
    return goal


async def rows(db: AsyncSession) -> int:
    return await db.scalar(select(func.count()).select_from(GoalPlay)) or 0


@pytest.fixture
async def twins(parent_client: AsyncClient, parent: Family, kid: Kid) -> str:
    """18 pairs, all for the same goal, shared with Aina."""
    game = await new_game(parent, TWINS)
    await share(parent_client, game, kid)
    return game


def test_only_what_the_owner_agreed_to_is_stored() -> None:
    """SAFE-1. Adding a column means collecting something new about a child, so ask first."""
    # Agreed on 2026-12-28 (D-28). Nothing of the game itself is here, because this outlives it.
    assert set(GoalPlay.__table__.columns.keys()) == {
        "child_id",
        "objective_id",
        "round_id",
        "played_at",
        "asked",
        "got_right",
    }


async def test_a_finished_round_counts_once_for_each_of_its_goals(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    parent: Family,
    kid: Kid,
    db: AsyncSession,
) -> None:
    """The server knows the goals from the game itself. The screen says only how many tries."""
    game = await new_game(parent, SPRINT)
    await share(parent_client, game, kid)
    items = questions(sample(SPRINT).content)
    slow = {next(it.id for it in items if it.goal == code) for code in ("3Ni.07", "3Nc.02")}
    first = {it.id: 3 if it.id in slow else 1 for it in items}
    round_id = str(uuid4())
    await start(kids_client, game, round_id)
    assert await rows(db) == 0
    assert (await finish(kids_client, round_id, first)).status_code == 200
    # The reply got lost, so it's sent again. The first result counts, for the goals too.
    await finish(kids_client, round_id, dict.fromkeys(first, 1))

    found = await db.execute(
        select(Objective.code, GoalPlay.got_right, GoalPlay.asked).join(
            Objective, Objective.id == GoalPlay.objective_id
        )
    )
    assert {(code, right, asked) for code, right, asked in found} == {
        ("3Ni.07", 9, 10),
        ("3Ni.04", 2, 2),
        ("3Nc.02", 1, 2),
        ("3Ni.03", 1, 1),
    }


async def test_what_a_parent_sees(
    parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid, twins: str, clock: Clock
) -> None:
    clock.time = clock.time.replace(microsecond=0)
    assert await progress(parent_client, kid) == NOTHING
    await play(kids_client, twins, TWINS, wrong=1)
    assert await progress(parent_client, kid) == {
        "goals": [
            {
                "code": TIMES_TABLES,
                "state": "practising",
                "right": 17,
                "asked": 18,
                "plays": 1,
                "last_played": f"{clock.time:%Y-%m-%dT%H:%M:%SZ}",
            }
        ]
    }
    clock.move(minutes=10)
    await play(kids_client, twins, TWINS, wrong=2)
    assert await one_goal(parent_client, kid) == {
        "code": TIMES_TABLES,
        "state": "doing_well",
        "right": 33,
        "asked": 36,
        "plays": 2,
        "last_played": f"{clock.time:%Y-%m-%dT%H:%M:%SZ}",
    }


async def test_well_then_badly_and_well_again(
    parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid, twins: str, clock: Clock
) -> None:
    states = []
    for wrong in (0, 0, 18, 0, 0):
        clock.move(minutes=5)
        await play(kids_client, twins, TWINS, wrong=wrong)
        states.append((await one_goal(parent_client, kid))["state"])
    assert states == ["practising", "doing_well", "practising", "practising", "doing_well"]


async def test_a_result_that_arrives_late_is_still_the_older_play(
    parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid, twins: str, clock: Clock
) -> None:
    """A tablet lost its connection, and meanwhile the child went on with a phone."""
    began = clock.time.replace(microsecond=0)
    clock.time = began
    late = str(uuid4())
    await start(kids_client, twins, late)
    for _ in range(2):
        clock.move(minutes=10)
        await play(kids_client, twins, TWINS)
    clock.move(minutes=10)
    assert (await finish(kids_client, late, tries_for(TWINS, wrong=18))).status_code == 200
    goal = await one_goal(parent_client, kid)
    assert (goal["state"], goal["right"], goal["plays"]) == ("doing_well", 36, 2)
    assert goal["last_played"] == f"{began + timedelta(minutes=20):%Y-%m-%dT%H:%M:%SZ}"


async def test_goals_are_in_the_order_of_the_list(
    parent_client: AsyncClient, kids_client: AsyncClient, parent: Family, kid: Kid, db: AsyncSession
) -> None:
    game = await new_game(parent, SPRINT)
    await share(parent_client, game, kid)
    await play(kids_client, game, SPRINT)
    codes = [it["code"] for it in (await progress(parent_client, kid))["goals"]]
    listed = await db.scalars(
        select(Objective.code).where(Objective.code.in_(codes)).order_by(Objective.position)
    )
    assert codes == list(listed)
    assert len(codes) == 4


async def test_what_does_not_count(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    kid: Kid,
    brother: Kid,
    shared_game: str,
    twins: str,
    db: AsyncSession,
) -> None:
    """A round that isn't finished, a game without goals, another subject and another child."""
    # Only a subject with an offered list has progress at all.
    english = update(SyllabusEdition).where(SyllabusEdition.subject == "english")
    await db.execute(english.values(offered=True))
    await db.commit()
    await start(kids_client, twins)
    await play(kids_client, shared_game)
    assert await progress(parent_client, kid) == NOTHING
    await play(kids_client, twins, TWINS)
    assert await progress(parent_client, kid, "english") == NOTHING
    assert await progress(parent_client, brother) == NOTHING


async def test_a_goal_to_do_together_never_has_a_state(
    parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid, twins: str, db: AsyncSession
) -> None:
    """CURR-8. It may have been one for games when it was played."""
    await play(kids_client, twins, TWINS)
    await db.execute(
        update(Objective).where(Objective.code == TIMES_TABLES).values(practice="together")
    )
    await db.commit()
    assert await progress(parent_client, kid) == NOTHING


async def test_it_stays_whatever_happens_to_the_game(
    parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid, twins: str
) -> None:
    await play(kids_client, twins, TWINS, wrong=3)
    before = await progress(parent_client, kid)
    await share(parent_client, twins)
    assert await progress(parent_client, kid) == before
    assert (await parent_client.delete(f"/api/games/{twins}")).status_code == 204
    assert await progress(parent_client, kid) == before
    assert before["goals"][0]["right"] == 15


async def test_it_goes_with_the_child(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    brothers_client: AsyncClient,
    kid: Kid,
    brother: Kid,
    twins: str,
    db: AsyncSession,
) -> None:
    """SAFE-3, and also when the game went first."""
    await share(parent_client, twins, kid, brother)
    await play(kids_client, twins, TWINS)
    await play(brothers_client, twins, TWINS)
    await parent_client.delete(f"/api/games/{twins}")
    assert await rows(db) == 2
    assert (await parent_client.delete(f"/api/children/{kid.id}")).status_code == 204
    assert (await db.scalars(select(GoalPlay.child_id))).all() == [UUID(brother.id)]
    gone = await parent_client.request("DELETE", "/api/account", json={"password": PASSWORD})
    assert gone.status_code == 204
    assert await rows(db) == 0


async def test_only_their_own_parent_may_look(
    parent_client: AsyncClient, strangers_client: AsyncClient, kids_client: AsyncClient, kid: Kid
) -> None:
    where = f"/api/children/{kid.id}/progress?subject=maths"
    theirs = await strangers_client.get(where)
    nobody = await parent_client.get(f"/api/children/{uuid4()}/progress?subject=maths")
    assert (theirs.status_code, theirs.json()) == (404, {"detail": "We can't find that child."})
    assert (nobody.status_code, nobody.json()) == (404, theirs.json())
    assert (await kids_client.get(where)).status_code == 403


@pytest.mark.parametrize("asked", ["?subject=dinosaurs", "?subject=", ""])
async def test_an_unknown_subject(parent_client: AsyncClient, kid: Kid, asked: str) -> None:
    assert (await parent_client.get(f"/api/children/{kid.id}/progress{asked}")).status_code == 422


async def add_plays(
    db: AsyncSession, kid: Kid, code: str, plays: Sequence[Play], newest: datetime
) -> None:
    """The newest play comes first, and each of the others was a day earlier."""
    objective_id = await db.scalar(select(Objective.id).where(Objective.code == code))
    db.add_all(
        GoalPlay(
            child_id=UUID(kid.id),
            objective_id=objective_id,
            round_id=uuid4(),
            played_at=newest - timedelta(days=number),
            asked=it.asked,
            got_right=it.right,
        )
        for number, it in enumerate(plays)
    )
    await db.commit()


async def test_a_child_who_played_for_years(
    parent_client: AsyncClient, kid: Kid, twins: str, db: AsyncSession, clock: Clock
) -> None:
    """Only the newest plays count, however many there are. One question each is the longest way."""
    await add_plays(db, kid, TIMES_TABLES, [Play(1, 1)] * 9 + [Play(0, 1)] * 400, clock.now())
    goal = await one_goal(parent_client, kid)
    assert (goal["state"], goal["right"], goal["asked"], goal["plays"]) == ("doing_well", 9, 10, 10)


async def delete_it(client: AsyncClient, what: str, kid: Kid, game: str) -> Response:
    if what == "the account":
        return await client.request("DELETE", "/api/account", json={"password": PASSWORD})
    where = {"the child": f"/api/children/{kid.id}", "the game": f"/api/games/{game}"}
    return await client.delete(where[what])


@pytest.mark.parametrize("what", ["the child", "the account", "the game"])
async def test_something_is_deleted_while_rounds_are_finished(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    kid: Kid,
    twins: str,
    db: AsyncSession,
    server_log: Any,
    what: str,
) -> None:
    """Neither waits for the other for ever, and nothing is left of a child who's gone."""
    round_ids = [str(uuid4()) for _ in range(8)]
    for round_id in round_ids:
        await start(kids_client, twins, round_id)
    finishing = [finish(kids_client, it, tries_for(TWINS)) for it in round_ids]
    *finished, deleted = await asyncio.gather(
        *finishing, delete_it(parent_client, what, kid, twins)
    )
    assert deleted.status_code == 204
    assert {it.status_code for it in finished} <= {200, 401, 403, 404}
    saved = sum(it.status_code == 200 for it in finished)
    assert await rows(db) == (saved if what == "the game" else 0)
    assert "deadlock" not in server_log()


async def test_finishing_a_round_of_a_child_who_is_being_deleted(
    kids_client: AsyncClient, kid: Kid, twins: str, db: AsyncSession
) -> None:
    round_id = str(uuid4())
    await start(kids_client, twins, round_id)
    await db.execute(delete(Child).where(Child.id == UUID(kid.id)))
    reply = await finish_first(db, finish(kids_client, round_id, tries_for(TWINS)))
    assert reply.status_code == 404
    assert await rows(db) == 0


async def test_finishing_twice_at_the_same_moment(
    parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid, twins: str
) -> None:
    round_id = str(uuid4())
    await start(kids_client, twins, round_id)
    results = [tries_for(TWINS, wrong) for wrong in (0, 2, 9) * 3]
    replies = await asyncio.gather(*(finish(kids_client, round_id, it) for it in results))
    assert [it.status_code for it in replies] == [200] * 9
    goal = await one_goal(parent_client, kid)
    assert (goal["plays"], goal["asked"]) == (1, 18)
