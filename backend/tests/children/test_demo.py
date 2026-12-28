from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db import SessionFactory
from app.games.models import Round
from app.games.samples import SAMPLES
from app.progress.models import GoalPlay
from app.syllabus.load import DATA, load
from app.syllabus.models import Objective
from app.tools.demo import EMAIL, PASSWORD, make_demo_family
from tests.helpers import Kid, add_child, enter, my_games, play, share

PRACTISING, DOING_WELL = "practising", "doing_well"
TIMES_TABLES = "3Ni.07"
# For each goal: its state, how many were right and asked, over how many plays, and how many days
# ago the last one was.
AINA = {
    "3Nc.02": (PRACTISING, 5, 6, 3, 3),
    "3Ni.03": (PRACTISING, 3, 3, 3, 3),
    "3Ni.04": (DOING_WELL, 11, 12, 3, 3),
    "3Ni.06": (PRACTISING, 1, 2, 2, 6),
    # It was going well until three days ago.
    TIMES_TABLES: (PRACTISING, 15, 20, 2, 3),
    "3Ni.08": (PRACTISING, 3, 6, 2, 6),
    "3Nm.01": (DOING_WELL, 17, 20, 2, 2),
    "3Nm.02": (PRACTISING, 5, 8, 1, 5),
    "3Np.04": (DOING_WELL, 18, 20, 2, 9),
    "3Nf.01": (DOING_WELL, 14, 16, 2, 12),
    "3Nf.05": (PRACTISING, 3, 6, 1, 16),
    "3Gt.02": (PRACTISING, 11, 20, 2, 1),
}
DANISH = {
    "5Ni.06": (PRACTISING, 6, 10, 1, 7),
    "5Nf.04": (PRACTISING, 10, 16, 2, 4),
    "5Nf.07": (PRACTISING, 5, 8, 1, 18),
    "5Gg.07": (PRACTISING, 7, 10, 1, 2),
}


@pytest.fixture(autouse=True)
async def syllabus() -> None:
    """`make demo` loads it first, because the games are linked to it."""
    async with SessionFactory() as db:
        await load(db, DATA)


async def test_demo_family_can_be_made_twice(client: AsyncClient) -> None:
    for _ in range(2):
        await make_demo_family()
        reply = await client.post("/api/auth/sign-in", json={"email": EMAIL, "password": PASSWORD})
        assert reply.status_code == 200
        children = (await client.get("/api/children")).json()
        assert [(child["nickname"], child["year"]) for child in children] == [
            ("Aina", 3),
            ("Danish", 5),
        ]


async def test_demo_family_has_every_sample_and_two_are_shared(
    client: AsyncClient, other_client: AsyncClient
) -> None:
    """The second time, everything is as it was, whatever they did with it."""
    for _ in range(2):
        await make_demo_family()
        for device in (client, other_client):
            await device.post("/api/auth/sign-in", json={"email": EMAIL, "password": PASSWORD})
        names = {it["id"]: it["nickname"] for it in (await client.get("/api/children")).json()}
        games = (await client.get("/api/games")).json()
        assert sorted(it["title"] for it in games) == sorted(it.title for it in SAMPLES)
        assert len(games) == 10
        shared = {
            it["title"]: [names[child_id] for child_id in it["shared_with"]]
            for it in games
            if it["shared_with"]
        }
        assert shared == {"Rounding nests": ["Aina"], "Times table twins": ["Aina", "Danish"]}

        aina = Kid(id=next(iter(names)), nickname="Aina", pin="1234")
        await enter(other_client, aina)
        home = await my_games(other_client)
        assert [it["is_new"] for it in home] == [True, True]

        for game in games:
            await share(client, game["id"], aina)
        nests = next(it for it in home if it["title"] == "Rounding nests")
        assert (await play(other_client, nests["id"])).json()["stars"] == 3


async def test_demo_family_starts_fresh_and_leaves_others_alone(
    client: AsyncClient, parent_client: AsyncClient
) -> None:
    await add_child(parent_client, nickname="Real")
    await make_demo_family()
    names = [child["nickname"] for child in (await parent_client.get("/api/children")).json()]
    assert names == ["Real"]


async def test_demo_family_is_refused_in_production(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "environment", "production")
    with pytest.raises(SystemExit):
        await make_demo_family()


async def sign_in_as_demo_parent(client: AsyncClient) -> dict[str, str]:
    """Returns the ID of each child."""
    await client.post("/api/auth/sign-in", json={"email": EMAIL, "password": PASSWORD})
    return {it["nickname"]: it["id"] for it in (await client.get("/api/children")).json()}


async def how_its_going(client: AsyncClient, child_id: str) -> dict[str, tuple[Any, ...]]:
    reply = await client.get(f"/api/children/{child_id}/progress", params={"subject": "maths"})
    assert reply.status_code == 200, reply.text
    return {
        it["code"]: (it["state"], it["right"], it["asked"], it["plays"], days_since(it))
        for it in reply.json()["goals"]
    }


def days_since(goal: dict[str, Any]) -> int:
    return round((datetime.now(UTC) - datetime.fromisoformat(goal["last_played"])) / timedelta(1))


async def topics(client: AsyncClient, year: int) -> dict[str, str]:
    """The topic of each goal that a game can practise in this year."""
    reply = await client.get("/api/syllabus/maths", params={"year": year})
    return {
        goal["code"]: topic["name"]
        for area in reply.json()["areas"]
        for topic in area["topics"]
        for goal in topic["objectives"]
        if goal["practice"] == "game"
    }


async def test_demo_children_have_some_progress(client: AsyncClient) -> None:
    """So the owner sees every state on the page, and it isn't empty."""
    await make_demo_family()
    children = await sign_in_as_demo_parent(client)
    assert await how_its_going(client, children["Aina"]) == AINA
    assert await how_its_going(client, children["Danish"]) == DANISH


@pytest.mark.parametrize(("year", "goals"), [(3, AINA), (5, DANISH)])
async def test_demo_progress_is_in_the_childs_own_year(
    client: AsyncClient, year: int, goals: dict[str, tuple[Any, ...]]
) -> None:
    """The page shows one year. Most of it is still to come, and the rest isn't all in one spot."""
    await make_demo_family()
    await sign_in_as_demo_parent(client)
    topic_of = await topics(client, year)
    assert goals.keys() <= topic_of.keys()
    assert len(goals) < len(topic_of) / 2
    assert len({topic_of[code] for code in goals}) >= 3


async def test_one_of_ainas_goals_did_well_before_it_slipped(
    client: AsyncClient, db: AsyncSession
) -> None:
    await make_demo_family()
    aina = (await sign_in_as_demo_parent(client))["Aina"]
    assert (await how_its_going(client, aina))[TIMES_TABLES][0] == PRACTISING
    a_week_ago = datetime.now(UTC) - timedelta(days=7)
    goal = select(Objective.id).where(Objective.code == TIMES_TABLES).scalar_subquery()
    await db.execute(
        delete(GoalPlay).where(GoalPlay.objective_id == goal, GoalPlay.played_at > a_week_ago)
    )
    await db.commit()
    assert (await how_its_going(client, aina))[TIMES_TABLES][0] == DOING_WELL


async def test_demo_progress_goes_back_three_weeks(client: AsyncClient, db: AsyncSession) -> None:
    await make_demo_family()
    aina = (await sign_in_as_demo_parent(client))["Aina"]
    first, last = (
        await db.execute(
            select(func.min(GoalPlay.played_at), func.max(GoalPlay.played_at)).where(
                GoalPlay.child_id == aina
            )
        )
    ).one()
    now = datetime.now(UTC)
    assert timedelta(days=20) < now - first < timedelta(days=22)
    assert last < now
    # What a round left for its goals counts from when it began.
    rounds = await db.execute(
        select(Round.started_at, Round.finished_at, GoalPlay.played_at).join(
            GoalPlay, GoalPlay.round_id == Round.id
        )
    )
    moments = rounds.all()
    assert moments
    for started, finished, played in moments:
        assert started == played
        assert finished is not None
        assert timedelta(0) <= finished - started < timedelta(hours=1)


async def test_demo_progress_is_put_back_too(
    client: AsyncClient, other_client: AsyncClient
) -> None:
    """Whatever they played or deleted, it starts again from the same place."""
    await make_demo_family()
    aina = (await sign_in_as_demo_parent(client))["Aina"]
    games = {it["title"]: it["id"] for it in (await client.get("/api/games")).json()}
    await sign_in_as_demo_parent(other_client)
    await enter(other_client, Kid(id=aina, nickname="Aina", pin="1234"))
    for _ in range(2):
        twins = "Times table twins"
        assert (await play(other_client, games[twins], twins)).status_code == 200
    assert (await how_its_going(client, aina))[TIMES_TABLES] == (DOING_WELL, 36, 36, 2, 0)
    # The games they really played can be deleted, and what they learned stays.
    before = await how_its_going(client, aina)
    assert (await client.delete(f"/api/games/{games['Meadow sprint']}")).status_code == 204
    assert await how_its_going(client, aina) == before

    await make_demo_family()
    children = await sign_in_as_demo_parent(client)
    assert await how_its_going(client, children["Aina"]) == AINA
    assert await how_its_going(client, children["Danish"]) == DANISH
