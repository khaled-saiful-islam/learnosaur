import pytest
from httpx import AsyncClient

from app.config import settings
from app.games.samples import SAMPLES
from app.tools.demo import EMAIL, PASSWORD, make_demo_family
from tests.helpers import Kid, add_child, enter, my_games, play, share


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
