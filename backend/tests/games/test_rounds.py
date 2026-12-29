"""What a child sees and plays, and what counts as a result."""

from typing import Any
from uuid import UUID, uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.games.content import check_content, questions
from app.games.models import Round
from app.games.pick import asked_in
from tests.helpers import (
    Family,
    Kid,
    enter,
    finish,
    my_games,
    new_game,
    new_kid,
    play,
    sample,
    share,
    start,
    tries_for,
)

NO_GAME = {"detail": "We can't find that game."}
ALL_RIGHT = tries_for("Rounding nests")


async def count_rounds(db: AsyncSession) -> int:
    return await db.scalar(select(func.count()).select_from(Round)) or 0


def test_only_the_agreed_result_is_stored() -> None:
    """SAFE-1. Adding a column here means collecting something new, so ask the owner first."""
    # How it went for each goal is in `GoalPlay` (D-28).
    agreed = {"started_at", "finished_at", "first_time_right", "items", "stars"}
    assert set(Round.__table__.columns.keys()) == agreed | {"id", "game_id", "child_id"}


async def test_a_new_game_on_the_childs_home(kids_client: AsyncClient, shared_game: str) -> None:
    assert (await kids_client.get("/api/child/home")).json() == {
        "nickname": "Aina",
        "avatar": "trike",
        "games": [
            {
                "id": shared_game,
                "title": "Rounding nests",
                "type": "sort",
                "subject": "maths",
                "level": "medium",
                "is_new": True,
                "best_stars": None,
            }
        ],
    }


async def test_new_games_come_first_then_the_latest_shared(
    parent_client: AsyncClient, kids_client: AsyncClient, parent: Family, kid: Kid
) -> None:
    """CHILD-3. The order they were made in doesn't matter."""
    titles = ("Rounding nests", "Times table twins", "Number line-up", "Meadow sprint")
    games = {title: await new_game(parent, title) for title in titles}
    for title in ("Meadow sprint", "Rounding nests", "Number line-up", "Times table twins"):
        await share(parent_client, games[title], kid)
    for title in ("Times table twins", "Rounding nests"):
        await play(kids_client, games[title])
    assert [(it["title"], it["is_new"]) for it in await my_games(kids_client)] == [
        ("Number line-up", True),
        ("Meadow sprint", True),
        ("Times table twins", False),
        ("Rounding nests", False),
    ]


async def test_a_game_is_new_until_it_is_finished(
    kids_client: AsyncClient, shared_game: str
) -> None:
    round_id = str(uuid4())
    await start(kids_client, shared_game, round_id)
    assert [(it["is_new"], it["best_stars"]) for it in await my_games(kids_client)] == [
        (True, None)
    ]
    await finish(kids_client, round_id, ALL_RIGHT)
    assert [(it["is_new"], it["best_stars"]) for it in await my_games(kids_client)] == [(False, 3)]


async def test_a_brothers_result_is_his_own(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    brothers_client: AsyncClient,
    kid: Kid,
    brother: Kid,
    game: str,
) -> None:
    await share(parent_client, game, kid, brother)
    await play(brothers_client, game)
    assert [(it["is_new"], it["best_stars"]) for it in await my_games(kids_client)] == [
        (True, None)
    ]
    assert (await play(kids_client, game, wrong=1)).json() == {"stars": 2, "best_stars": 2}
    assert (await my_games(brothers_client))[0]["best_stars"] == 3


async def test_starting_a_round(kids_client: AsyncClient, shared_game: str) -> None:
    """GAME-6. The game has 18 questions, and a round asks 12 of them."""
    round_id = uuid4()
    reply = await start(kids_client, shared_game, str(round_id))
    assert reply.status_code == 201
    started = reply.json()
    asked = check_content(started.pop("content"))
    assert asked == asked_in(sample("Rounding nests").content, round_id)
    assert len(questions(asked)) == 12
    assert started == {
        "id": shared_game,
        "title": "Rounding nests",
        "type": "sort",
        "subject": "maths",
        "level": "medium",
        "listen": False,
        # Another round has other ones.
        "more": True,
    }


@pytest.mark.parametrize(
    ("title", "child_year", "listen"),
    [
        ("Rounding nests", 3, False),
        ("Rounding nests", 2, True),
        ("Rounding nests", 1, True),
        ("One more egg", 3, True),
        ("One more egg", 1, True),
    ],
)
async def test_young_children_and_games_for_them_are_played_by_listening(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    parent: Family,
    kid: Kid,
    title: str,
    child_year: int,
    listen: bool,
) -> None:
    """GAME-7."""
    game = await new_game(parent, title)
    await share(parent_client, game, kid)
    await parent_client.patch(f"/api/children/{kid.id}", json={"year": child_year})
    assert (await start(kids_client, game)).json()["listen"] is listen


async def test_a_game_that_is_not_shared_looks_missing(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    brother: Kid,
    game: str,
    db: AsyncSession,
) -> None:
    """SHARE-2."""
    await share(parent_client, game, brother)
    for game_id in (game, str(uuid4())):
        reply = await start(kids_client, game_id)
        assert (reply.status_code, reply.json()) == (404, NO_GAME)
    assert await count_rounds(db) == 0


async def test_another_familys_child_cannot_play_it(
    strangers_client: AsyncClient, shared_game: str
) -> None:
    await enter(strangers_client, await new_kid(strangers_client, "Zara"))
    assert await my_games(strangers_client) == []
    assert (await start(strangers_client, shared_game)).status_code == 404


@pytest.mark.parametrize("body", [{}, {"id": None}, {"id": 1}, {"id": "x"}, {"id": "", "a": 1}])
async def test_a_round_needs_a_proper_id(
    kids_client: AsyncClient, shared_game: str, body: Any, db: AsyncSession
) -> None:
    reply = await kids_client.post(f"/api/child/games/{shared_game}/rounds", json=body)
    assert reply.status_code == 422
    assert await count_rounds(db) == 0


async def test_starting_again_after_a_lost_reply_is_the_same_round(
    kids_client: AsyncClient, shared_game: str, db: AsyncSession
) -> None:
    round_id = str(uuid4())
    first = await start(kids_client, shared_game, round_id)
    again = await start(kids_client, shared_game, round_id)
    assert (again.status_code, again.json()) == (201, first.json())
    await finish(kids_client, round_id, ALL_RIGHT)
    late = await start(kids_client, shared_game, round_id)
    assert (late.status_code, late.json()) == (201, first.json())
    assert await count_rounds(db) == 1
    # Starting it late doesn't open it again.
    late_finish = await finish(kids_client, round_id, tries_for("Rounding nests", wrong=9))
    assert late_finish.json() == {"stars": 3, "best_stars": 3}


async def test_a_round_belongs_to_one_child_and_one_game(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    brothers_client: AsyncClient,
    parent: Family,
    kid: Kid,
    brother: Kid,
    game: str,
    db: AsyncSession,
) -> None:
    other_game = await new_game(parent, "Times table twins")
    for it in (game, other_game):
        await share(parent_client, it, kid, brother)
    round_id = str(uuid4())
    await start(kids_client, game, round_id)
    for reply in (
        await start(kids_client, other_game, round_id),
        await start(brothers_client, game, round_id),
        await start(brothers_client, other_game, round_id),
        await finish(brothers_client, round_id, ALL_RIGHT),
        await finish(brothers_client, str(uuid4()), ALL_RIGHT),
    ):
        assert (reply.status_code, reply.json()) == (404, NO_GAME)
    only = (await db.scalars(select(Round))).one()
    assert (only.game_id, only.child_id) == (UUID(game), UUID(kid.id))
    assert only.finished_at is None


async def test_a_round_can_be_finished_after_unsharing(
    parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid, shared_game: str
) -> None:
    """SHARE-6."""
    round_id = str(uuid4())
    await start(kids_client, shared_game, round_id)
    await share(parent_client, shared_game)
    assert await my_games(kids_client) == []
    # Neither the same round nor a new one can be started now.
    assert (await start(kids_client, shared_game, round_id)).status_code == 404
    assert (await start(kids_client, shared_game)).status_code == 404

    reply = await finish(kids_client, round_id, ALL_RIGHT)
    assert (reply.status_code, reply.json()) == (200, {"stars": 3, "best_stars": 3})
    # It counts, and it's still there if the game is shared again.
    await share(parent_client, shared_game, kid)
    assert [(it["is_new"], it["best_stars"]) for it in await my_games(kids_client)] == [(False, 3)]


@pytest.mark.parametrize(("wrong", "stars"), [(0, 3), (1, 2), (9, 1)])
@pytest.mark.parametrize("title", ["Rounding nests", "Times table twins"])
async def test_stars_come_from_the_tries(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    parent: Family,
    kid: Kid,
    db: AsyncSession,
    title: str,
    wrong: int,
    stars: int,
) -> None:
    game = await new_game(parent, title)
    await share(parent_client, game, kid)
    reply = await play(kids_client, game, wrong)
    assert (reply.status_code, reply.json()) == (200, {"stars": stars, "best_stars": stars})
    played = (await db.scalars(select(Round))).one()
    items = 12
    assert (played.first_time_right, played.items, played.stars) == (items - wrong, items, stars)
    assert played.finished_at is not None
    assert played.finished_at >= played.started_at


async def test_finishing_the_same_round_twice_counts_once(
    kids_client: AsyncClient, shared_game: str, db: AsyncSession
) -> None:
    round_id = str(uuid4())
    await start(kids_client, shared_game, round_id)
    first = await finish(kids_client, round_id, tries_for("Rounding nests", wrong=2))
    before = (await db.execute(select(*Round.__table__.columns))).all()
    await db.rollback()
    for wrong in (2, 0, 9):
        again = await finish(kids_client, round_id, tries_for("Rounding nests", wrong))
        assert (again.status_code, again.json()) == (200, first.json())
    assert (await db.execute(select(*Round.__table__.columns))).all() == before


async def test_a_worse_result_does_not_replace_the_best(
    kids_client: AsyncClient, shared_game: str
) -> None:
    results = [(await play(kids_client, shared_game, wrong=it)).json() for it in (2, 0, 9)]
    assert results == [
        {"stars": 2, "best_stars": 2},
        {"stars": 3, "best_stars": 3},
        {"stars": 1, "best_stars": 3},
    ]
    assert (await my_games(kids_client))[0]["best_stars"] == 3


async def test_another_games_result_does_not_count_here(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    parent: Family,
    kid: Kid,
    shared_game: str,
) -> None:
    other = await new_game(parent, "Times table twins")
    await share(parent_client, other, kid)
    await play(kids_client, other)
    assert (await play(kids_client, shared_game, wrong=9)).json() == {"stars": 1, "best_stars": 1}


FIRST, *REST = ALL_RIGHT


@pytest.mark.parametrize(
    "tries",
    [
        {},
        None,
        list(ALL_RIGHT),
        # Fewer than were asked
        dict.fromkeys(REST[:11], 1),
        # None of them is in this game
        {f"x{number}": 1 for number in range(12)},
        # More than any game ever had
        {**ALL_RIGHT, **{f"x{number}": 1 for number in range(12)}},
        {**dict.fromkeys(REST, 1), FIRST.upper(): 1},
        *({**ALL_RIGHT, FIRST: number} for number in (0, -1, 100, 1.0, 1.5, "1", True, None, [1])),
    ],
)
async def test_tries_must_fit_the_game(
    kids_client: AsyncClient, shared_game: str, tries: Any
) -> None:
    round_id = str(uuid4())
    await start(kids_client, shared_game, round_id)
    reply = await finish(kids_client, round_id, tries)
    assert reply.status_code == 422
    assert reply.json() == {"detail": "Check what you entered and try again.", "fields": ["tries"]}
    # Nothing was counted, so it can still be finished properly.
    assert (await my_games(kids_client))[0]["is_new"] is True
    assert (await finish(kids_client, round_id, {**ALL_RIGHT, FIRST: 99})).json()["stars"] == 2
    # And a finished round is no reason to accept anything.
    assert (await finish(kids_client, round_id, tries)).status_code == 422


async def test_the_screen_cannot_send_its_own_stars(
    kids_client: AsyncClient, shared_game: str
) -> None:
    round_id = str(uuid4())
    await start(kids_client, shared_game, round_id)
    body = {"tries": ALL_RIGHT, "stars": 3}
    reply = await kids_client.put(f"/api/child/rounds/{round_id}", json=body)
    assert reply.status_code == 422
