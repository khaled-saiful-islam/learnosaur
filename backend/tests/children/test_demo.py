import pytest
from httpx import AsyncClient

from app.config import settings
from app.tools.demo import EMAIL, PASSWORD, make_demo_family
from tests.helpers import add_child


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
