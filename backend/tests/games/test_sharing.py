"""What a parent sees of their games, and who they share them with."""

from typing import Any
from uuid import UUID, uuid4

import pytest
from httpx import AsyncClient, Response
from sqlalchemy import event, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import engine
from app.games.content import read_content
from app.games.models import Game, Round, Share
from tests.helpers import (
    PASSWORD,
    Family,
    Kid,
    my_games,
    new_game,
    new_kid,
    play,
    sample,
    share,
    share_after,
    start,
)

NO_GAME = {"detail": "We can't find that game."}
NO_CHILD = {"detail": "We can't find that child."}


async def shared_with(client: AsyncClient, game_id: str) -> list[str]:
    reply = await client.get(f"/api/games/{game_id}")
    ids: list[str] = reply.json()["shared_with"]
    return ids


async def test_a_new_family_has_no_games(parent_client: AsyncClient) -> None:
    assert (await parent_client.get("/api/games")).json() == []


async def test_games_are_listed_newest_first(parent_client: AsyncClient, parent: Family) -> None:
    sorting = await new_game(parent, "Rounding nests")
    matching = await new_game(parent, "One more egg")
    reply = await parent_client.get("/api/games")
    assert reply.status_code == 200
    assert reply.json() == [
        {
            "id": matching,
            "title": "One more egg",
            "type": "match",
            "subject": "maths",
            "year": 1,
            "level": "easy",
            "shared_with": [],
        },
        {
            "id": sorting,
            "title": "Rounding nests",
            "type": "sort",
            "subject": "maths",
            "year": 3,
            "level": "medium",
            "shared_with": [],
        },
    ]


async def test_the_list_does_not_load_what_is_inside_each_game(
    parent_client: AsyncClient, kids_client: AsyncClient, shared_game: str
) -> None:
    """Only its type, which the database picks out by itself."""
    asked: list[str] = []

    def note(_c: Any, _cursor: Any, statement: str, *_: Any) -> None:
        asked.append(statement)

    event.listen(engine.sync_engine, "before_cursor_execute", note)
    try:
        await parent_client.get("/api/games")
        await kids_client.get("/api/child/home")
    finally:
        event.remove(engine.sync_engine, "before_cursor_execute", note)
    about_games = [it for it in asked if "FROM games" in it or "JOIN games" in it]
    assert len(about_games) == 2
    assert all(it.count("content") == it.count("content ->>") for it in about_games)


@pytest.mark.parametrize(
    ("title", "listen", "goals"),
    [
        ("Rounding nests", False, []),
        ("Times table twins", False, ["3Ni.07"]),
        ("Little nest, big nest", True, ["1Np.03"]),
    ],
)
async def test_opening_a_game_shows_what_is_inside(
    parent_client: AsyncClient, parent: Family, title: str, listen: bool, goals: list[str]
) -> None:
    game = await new_game(parent, title)
    reply = await parent_client.get(f"/api/games/{game}")
    assert reply.status_code == 200
    opened = reply.json()
    assert read_content(opened.pop("content")) == sample(title).content
    assert opened.pop("listen") is listen
    assert opened.pop("prompt") is None  # We wrote it ourselves.
    assert opened.pop("read_first") is False
    assert [it["code"] for it in opened.pop("goals")] == goals
    assert [opened] == (await parent_client.get("/api/games")).json()


async def test_sharing_with_one_with_both_and_with_nobody(
    parent_client: AsyncClient, kid: Kid, brother: Kid, game: str
) -> None:
    for kids in ([kid], [brother], [brother, kid], [kid], []):
        reply = await share(parent_client, game, *kids)
        assert reply.status_code == 200
        # Always in the order the children were added, however they were sent.
        assert reply.json()["shared_with"] == [it.id for it in (kid, brother) if it in kids]
        assert [reply.json()] == (await parent_client.get("/api/games")).json()


async def test_only_the_child_it_is_shared_with_sees_it(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    brothers_client: AsyncClient,
    brother: Kid,
    shared_game: str,
) -> None:
    """SHARE-3."""
    assert [it["id"] for it in await my_games(kids_client)] == [shared_game]
    assert await my_games(brothers_client) == []
    await share(parent_client, shared_game, brother)
    assert await my_games(kids_client) == []
    assert [it["id"] for it in await my_games(brothers_client)] == [shared_game]


async def test_naming_a_child_twice_shares_once(
    parent_client: AsyncClient, kid: Kid, game: str
) -> None:
    assert (await share(parent_client, game, kid, kid)).json()["shared_with"] == [kid.id]


async def test_adding_the_brother_does_not_share_with_his_sister_again(
    parent_client: AsyncClient, kid: Kid, brother: Kid, shared_game: str, db: AsyncSession
) -> None:
    """The date decides where a game stands on her home."""
    hers = select(Share.shared_at).where(Share.child_id == UUID(kid.id))
    before = await db.scalar(hers)
    await share(parent_client, shared_game, kid, brother)
    assert await db.scalar(hers) == before


CHANGED = {"detail": "Someone changed this a moment ago. Look again, then choose."}


async def test_a_screen_that_missed_a_change_must_look_again(
    parent_client: AsyncClient, kid: Kid, brother: Kid, shared_game: str
) -> None:
    """The other parent's choice is never undone by someone who hasn't seen it."""
    for seen, kids in (
        ([], [brother]),
        ([], [kid, brother]),
        ([brother.id], []),
        ([kid.id, brother.id], [brother]),
    ):
        reply = await share_after(parent_client, shared_game, seen, *kids)
        assert (reply.status_code, reply.json()) == (409, CHANGED)
        assert await shared_with(parent_client, shared_game) == [kid.id]


async def test_what_is_already_so_can_be_asked_again(
    parent_client: AsyncClient, kid: Kid, brother: Kid, game: str
) -> None:
    """The first reply may be lost on its way, and then the same tap is sent again."""
    for _ in range(2):
        reply = await share_after(parent_client, game, [], kid, brother)
        assert (reply.status_code, reply.json()["shared_with"]) == (200, [kid.id, brother.id])


async def test_the_order_of_who_had_it_does_not_matter(
    parent_client: AsyncClient, kid: Kid, brother: Kid, game: str
) -> None:
    await share(parent_client, game, kid, brother)
    reply = await share_after(parent_client, game, [brother.id, kid.id])
    assert (reply.status_code, reply.json()["shared_with"]) == (200, [])


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"child_ids": []},
        {"instead_of": []},
        *(
            {"child_ids": [], "instead_of": [], field: wrong}
            for field in ("child_ids", "instead_of")
            for wrong in (None, "all", ["Aina"], [None])
        ),
        {"child_ids": [], "instead_of": [], "year": 3},
        [],
    ],
)
async def test_a_request_that_makes_no_sense_changes_nothing(
    parent_client: AsyncClient, kid: Kid, shared_game: str, body: Any
) -> None:
    reply = await parent_client.put(f"/api/games/{shared_game}/shares", json=body)
    assert reply.status_code == 422
    assert await shared_with(parent_client, shared_game) == [kid.id]


async def test_a_game_cannot_be_shared_with_another_familys_child(
    parent_client: AsyncClient,
    strangers_client: AsyncClient,
    kid: Kid,
    brother: Kid,
    shared_game: str,
) -> None:
    """The whole request is refused, also for the child who is theirs."""
    theirs = await new_kid(strangers_client, "Zara")
    nobody = Kid(id=str(uuid4()), nickname="", pin="")
    for stranger in (theirs, nobody):
        for kids in ([stranger], [brother, stranger], [stranger, brother]):
            reply = await share(parent_client, shared_game, *kids)
            assert (reply.status_code, reply.json()) == (404, NO_CHILD)
            assert await shared_with(parent_client, shared_game) == [kid.id]


async def test_another_familys_game_looks_missing(
    parent_client: AsyncClient,
    strangers_client: AsyncClient,
    kid: Kid,
    shared_game: str,
) -> None:
    theirs = await new_kid(strangers_client, "Zara")

    async def everything(game_id: str) -> list[Response]:
        return [
            await strangers_client.get(f"/api/games/{game_id}"),
            await share(strangers_client, game_id),
            await share(strangers_client, game_id, theirs),
        ]

    for reply in [*await everything(shared_game), *await everything(str(uuid4()))]:
        assert (reply.status_code, reply.json()) == (404, NO_GAME)
    assert (await strangers_client.get("/api/games")).json() == []
    assert await shared_with(parent_client, shared_game) == [kid.id]


async def test_a_parents_own_play_is_not_a_result(
    parent_client: AsyncClient, shared_game: str, db: AsyncSession
) -> None:
    """A parent plays with the content they already have. Rounds are only for children."""
    assert (await start(parent_client, shared_game)).status_code == 403
    assert await db.scalar(select(func.count()).select_from(Round)) == 0


async def test_changing_the_year_keeps_games_and_results(
    parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid, shared_game: str
) -> None:
    """ACC-11."""
    await play(kids_client, shared_game, wrong=2)
    before = await my_games(kids_client)
    reply = await parent_client.patch(f"/api/children/{kid.id}", json={"year": 6})
    assert reply.status_code == 200
    assert await my_games(kids_client) == before
    assert before[0]["best_stars"] == 2
    assert await shared_with(parent_client, shared_game) == [kid.id]


async def test_deleting_a_child_removes_their_shares_and_rounds_only(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    brothers_client: AsyncClient,
    kid: Kid,
    brother: Kid,
    game: str,
    db: AsyncSession,
) -> None:
    await share(parent_client, game, kid, brother)
    await play(kids_client, game)
    await play(brothers_client, game)
    await parent_client.delete(f"/api/children/{kid.id}")
    assert await shared_with(parent_client, game) == [brother.id]
    assert (await db.scalars(select(Round.child_id))).all() == [UUID(brother.id)]
    assert (await my_games(brothers_client))[0]["best_stars"] == 3


async def test_deleting_a_family_leaves_other_families_games(
    parent_client: AsyncClient, other_parent: Family, shared_game: str, db: AsyncSession
) -> None:
    theirs = await new_game(other_parent)
    await parent_client.request("DELETE", "/api/account", json={"password": PASSWORD})
    assert (await db.scalars(select(Game.id))).all() == [UUID(theirs)]
