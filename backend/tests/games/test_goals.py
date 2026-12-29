"""Which goal each question practises (CURR-6, CURR-10), and who hears about it."""

from typing import Any
from uuid import UUID, uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.games.content import check_content, questions, read_content
from app.games.models import Game
from app.games.pick import asked_in
from app.games.samples import SAMPLES, NewGame
from app.games.service import GoalError, add_game, add_sample
from app.making.models import Build
from app.progress.models import GoalPlay
from app.syllabus.load import DATA, load, read_folder
from tests.games.test_content import quick
from tests.helpers import (
    Family,
    Kid,
    my_games,
    new_game,
    play,
    sample,
    share,
    start,
    tries_for,
)
from tests.making.stand_in import with_goals

# Work for an earlier year, so none of Year 3's goals is really practised by it.
WITHOUT_A_GOAL = {
    "Rounding nests": {f"i{number}" for number in range(1, 19)},
    "Meadow sprint": {"i1", "i2", "i4", "i5", "i7", "i9", "i14", "i16", "i21"},
    "Find the slip": {"i1", "i3", "i7"},
}


def every_key(part: Any) -> set[str]:
    if isinstance(part, dict):
        return set(part) | {key for value in part.values() for key in every_key(value)}
    if isinstance(part, list):
        return {key for value in part for key in every_key(value)}
    return set()


def test_every_sample_question_has_a_goal_of_its_year_or_is_known_to_have_none() -> None:
    [file] = [it for it in read_folder(DATA).values() if it.subject == "maths"]
    listed = {
        (year, it.code)
        for _, _, it in file.objectives()
        if it.practice == "game"
        for year in it.years
    }
    for game in SAMPLES:
        without = {it.id for it in questions(game.content) if it.goal is None}
        assert without == WITHOUT_A_GOAL.get(game.title, set()), game.title
        used = {(game.year, it.goal) for it in questions(game.content) if it.goal}
        assert used <= listed, game.title


@pytest.mark.parametrize("goal", ["", "3Ni 07", "a" * 21, 7])
def test_a_goal_that_is_no_code(goal: Any) -> None:
    raw = quick()
    with pytest.raises(ValueError, match="goal"):
        check_content({**raw, "items": [{**raw["items"][0], "goal": goal}, *raw["items"][1:]]})


@pytest.mark.parametrize(("year", "goal"), [(1, "1Np.03"), (3, "3Ni.07"), (6, "6Nc.02")])
async def test_a_new_game_is_as_long_in_every_year(
    db: AsyncSession, parent: Family, year: int, goal: str
) -> None:
    """GAME-6, D-32. Before, it needed up to 24 from Year 3 on."""
    await load(db, DATA)
    details: dict[str, Any] = {"title": "T", "subject": "maths", "year": year, "level": "easy"}

    async def add(count: int) -> None:
        content = with_goals(read_content(quick(count)), goal)
        await add_game(db, parent.id, NewGame(**details, content=content))

    for count in (9, 13, 24):
        with pytest.raises(ValueError, match=f"It needs 10 to 12 items, not {count}"):
            await add(count)
    for count in (10, 12):
        await add(count)


@pytest.mark.parametrize(
    "codes", [(None,), ("3Ni.07", None), ("3Ni.99",), ("1Np.03",), ("3Nc.01",)]
)
async def test_a_new_game_needs_a_listed_goal_for_every_question(
    db: AsyncSession, parent: Family, codes: tuple[str | None, ...]
) -> None:
    """None, one that doesn't exist, another year's, and one that isn't for a game."""
    await load(db, DATA)
    twins = sample("Times table twins")
    details = twins.model_dump(exclude={"content"})
    content = asked_in(twins.content, uuid4())
    with pytest.raises(GoalError):
        await add_game(db, parent.id, NewGame(**details, content=with_goals(content, *codes)))
    await add_game(db, parent.id, NewGame(**details, content=content))
    assert len((await db.scalars(select(Game))).all()) == 1


async def test_a_sample_cannot_have_an_unknown_goal_either(
    db: AsyncSession, parent: Family
) -> None:
    """Here, no list has been loaded."""
    with pytest.raises(GoalError):
        await add_sample(db, parent.id, sample("Times table twins"))


async def test_a_round_of_a_game_without_goals(
    kids_client: AsyncClient, shared_game: str, db: AsyncSession
) -> None:
    """As before Phase 4. There are stars, and nothing about any goal."""
    await play(kids_client, shared_game)
    assert (await db.scalars(select(GoalPlay))).all() == []
    assert (await my_games(kids_client))[0]["best_stars"] == 3


async def test_the_screen_cannot_send_goals(kids_client: AsyncClient, shared_game: str) -> None:
    round_id = str(uuid4())
    await start(kids_client, shared_game, round_id)
    body = {"tries": tries_for("Rounding nests"), "goals": {"3Ni.07": {"right": 9, "asked": 9}}}
    reply = await kids_client.put(f"/api/child/rounds/{round_id}", json=body)
    assert reply.status_code == 422


async def test_a_childs_copy_says_nothing_about_goals(
    parent_client: AsyncClient, kids_client: AsyncClient, parent: Family, kid: Kid
) -> None:
    title = "Times table twins"
    game = await new_game(parent, title)
    await share(parent_client, game, kid)
    copy = (await start(kids_client, game)).json()
    assert set(copy) == {
        *("id", "title", "type", "subject", "level", "listen", "content", "more"),
    }
    assert not {"goal", "goals", "prompt"} & every_key(copy)
    assert not {"goal", "goals", "prompt"} & every_key(await my_games(kids_client))
    assert "3Ni.07" not in str(copy)
    # A parent's copy has them.
    theirs = (await parent_client.get(f"/api/games/{game}")).json()
    assert {it["goal"] for it in theirs["content"]["pairs"]} == {"3Ni.07"}


async def test_a_goal_is_not_read_aloud(parent_client: AsyncClient, parent: Family) -> None:
    game = await new_game(parent, "Times table twins")
    for text, answer in (("3 × 4", 503), ("3Ni.07", 404)):  # 503: there's no voice in the tests.
        reply = await parent_client.get(f"/api/voice/{game}", params={"text": text})
        assert reply.status_code == answer


async def test_a_game_from_before_has_no_goals_and_still_opens(
    parent_client: AsyncClient, shared_game: str
) -> None:
    opened = (await parent_client.get(f"/api/games/{shared_game}")).json()
    assert (opened["prompt"], opened["goals"]) == (None, [])
    assert "goal" not in every_key(opened["content"])
    assert UUID(opened["id"])


@pytest.mark.parametrize(
    ("subject", "by_ai", "first"),
    [("science", True, True), ("science", False, False), ("maths", True, False)],
)
async def test_a_parent_reads_first_what_only_ai_has_checked(
    parent_client: AsyncClient,
    parent: Family,
    db: AsyncSession,
    subject: str,
    by_ai: bool,
    first: bool,
) -> None:
    """Now and then a reason about facts isn't true, and no code can tell (D-30)."""
    game = await new_game(parent, "Meadow sprint")
    await db.execute(update(Game).where(Game.id == UUID(game)).values(subject=subject))
    if by_ai:
        db.add(
            Build(
                **{"id": uuid4(), "parent_id": parent.id, "game_id": UUID(game)},
                **{
                    "subject": subject,
                    "year": 3,
                    "level": "easy",
                    "goals": [],
                    "prompt": "",
                    "step": "ready",
                },
            )
        )
    await db.commit()
    assert (await parent_client.get(f"/api/games/{game}")).json()["read_first"] is first
