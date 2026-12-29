"""A parent changes one question (SHARE-4). It's saved only if it's right (GAME-4)."""

import asyncio
from collections.abc import Callable
from datetime import timedelta
from time import monotonic
from typing import Any
from uuid import UUID

import pytest
from httpx import AsyncClient, Response
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.games.models import Game
from app.making import limits, wiring
from app.making.parts import Changed, Checker
from app.syllabus.load import DATA, load
from tests.helpers import (
    Family,
    Kid,
    add_child,
    finish,
    finish_first,
    new_game,
    share,
    start,
    tries_for,
)
from tests.making import stand_in as actor
from tests.making.builds import UseParts
from tests.making.stand_in import NOT_RIGHT

SPRINT = "Meadow sprint"
NO_GAME = {"detail": "We can't find that game."}


async def items_of(client: AsyncClient, game: str) -> dict[str, dict[str, Any]]:
    content = (await client.get(f"/api/games/{game}")).json()["content"]
    return {it["id"]: it for it in content.get("items", content.get("pairs"))}


async def change(client: AsyncClient, game: str, item: str = "i3", **changes: Any) -> Response:
    """What the screen does: the whole question as it was, with something else in it."""
    question = (await items_of(client, game))[item]
    return await change_from(client, game, question, **changes)


async def change_from(
    client: AsyncClient, game: str, seen: dict[str, Any], **changes: Any
) -> Response:
    """The parent opened the question a while ago, and it looked like this."""
    body = {**seen, **changes, "instead_of": seen}
    return await client.put(f"/api/games/{game}/items/{seen['id']}", json=body)


@pytest.fixture
async def sprint(parent: Family) -> str:
    return await new_game(parent, SPRINT)


@pytest.fixture
async def two_tables(parent: Family, db: AsyncSession) -> str:
    """A matching game with 8 pairs on each of two tables."""
    game = await new_game(parent, "Times table twins")
    stored = (await db.scalars(select(Game))).one()
    pairs = [{**it, "table": 2} if n >= 8 else it for n, it in enumerate(stored.content["pairs"])]
    stored.content = {**stored.content, "pairs": pairs}
    await db.commit()
    return game


async def test_a_right_change_is_saved(
    parent_client: AsyncClient, stand_in: UseParts, sprint: str
) -> None:
    before = await items_of(parent_client, sprint)
    new: dict[str, Any] = {
        "ask": "5 × 4",
        "choices": ["20", "9", "25"],
        "answer": 0,
        "why": "Count in fives, 4 times.",
    }
    reply = await change(parent_client, sprint, **new)
    assert reply.status_code == 200
    opened = (await parent_client.get(f"/api/games/{sprint}")).json()
    assert reply.json() == opened
    after = await items_of(parent_client, sprint)
    # The voice would have gone on saying "5 times 3".
    assert after["i3"] == {**before["i3"], **new, "say": None}
    assert after["i3"]["goal"] == "3Ni.07"
    assert {**after, "i3": 0} == {**before, "i3": 0}
    assert list(after) == list(before)


@pytest.mark.parametrize(
    ("title", "item", "right", "wrong"),
    [
        ("Rounding nests", "i1", {"text": "33"}, {"text": "38"}),
        ("Times table twins", "i1", {"left": "2 × 6"}, {"left": "2 × 7"}),
        ("Number line-up", "i1", {"cards": ["1", "2", "3"]}, {"cards": ["1", "3", "2"]}),
        (
            "Find the slip",
            "i4",
            {"lines": ["5 × 7 = 35", "1 × 7 = 8", "35 + 7 = 42"], "wrong": 1, "fix": "1 × 7 = 7"},
            {"wrong": 0},
        ),
        (SPRINT, "i3", {"choices": ["8", "15", "25"]}, {"answer": 0}),
    ],
)
async def test_a_wrong_answer_is_not_saved(
    parent_client: AsyncClient,
    stand_in: UseParts,
    parent: Family,
    db: AsyncSession,
    title: str,
    item: str,
    right: dict[str, Any],
    wrong: dict[str, Any],
) -> None:
    await load(db, DATA)  # A game without goals doesn't need the list, but a change does.
    game = await new_game(parent, title)
    before = await items_of(parent_client, game)
    reply = await change(parent_client, game, item, **wrong)
    assert (reply.status_code, reply.json()) == (422, {"detail": NOT_RIGHT})
    assert await items_of(parent_client, game) == before
    assert (await change(parent_client, game, item, **right)).status_code == 200
    assert await items_of(parent_client, game) != before


async def test_it_keeps_its_id_and_its_goal(
    parent_client: AsyncClient, stand_in: UseParts, sprint: str
) -> None:
    """Whatever the screen sends, so a round that's going on still counts."""
    changes = {"id": "i4", "goal": "3Nf.01", "why": "It's 15."}
    assert (await change(parent_client, sprint, **changes)).status_code == 200
    after = await items_of(parent_client, sprint)
    assert (after["i3"]["goal"], after["i3"]["why"]) == ("3Ni.07", "It's 15.")
    # One that had no goal doesn't get one like this either.
    assert (await change(parent_client, sprint, "i1", **changes)).status_code == 200
    assert "goal" not in (await items_of(parent_client, sprint))["i1"]


async def test_a_pair_stays_on_its_table(
    parent_client: AsyncClient, stand_in: UseParts, two_tables: str
) -> None:
    """The screen may leave it out, or send another one."""
    for table in ({}, {"table": 1}):
        pair = (await items_of(parent_client, two_tables))["i9"]
        seen = {name: it for name, it in pair.items() if name not in {"table", "goal"}}
        reply = await change_from(parent_client, two_tables, seen, **table, why=f"Look: {table}")
        assert reply.status_code == 200
        assert (await items_of(parent_client, two_tables))["i9"]["table"] == 2
    # The first table isn't written down, and a pair on it can't leave it either.
    assert (await change(parent_client, two_tables, "i1", table=2)).status_code == 200
    assert "table" not in (await items_of(parent_client, two_tables))["i1"]


async def test_only_what_the_voice_says_wrongly_is_dropped(
    parent_client: AsyncClient, stand_in: UseParts, sprint: str
) -> None:
    say = (await items_of(parent_client, sprint))["i3"]["say"]
    assert say
    await change(parent_client, sprint, why="Three fives.")
    assert (await items_of(parent_client, sprint))["i3"]["say"] == say
    await change(parent_client, sprint, ask="3 × 5", say="three fives")
    assert (await items_of(parent_client, sprint))["i3"]["say"] == "three fives"
    # Also when nothing else changes.
    await change(parent_client, sprint, say="three times five")
    assert (await items_of(parent_client, sprint))["i3"]["say"] == "three times five"


TWELVE: dict[str, Any] = {
    "ask": "Which word is 12?",
    "choices": ["twenty", "twelve", "two"],
    "answer": 1,
    "why": "1 ten and 2 ones.",
}


async def test_the_voice_does_not_say_the_answer(
    parent_client: AsyncClient, stand_in: UseParts, sprint: str
) -> None:
    """GAME-7. "Which word is 12?" would be read as "Which word is twelve?"."""
    seen = (await items_of(parent_client, sprint))["i3"]
    stand_in(check=fine)
    first = await change_from(parent_client, sprint, seen, **TWELVE)
    assert first.status_code == 200
    saved = (await items_of(parent_client, sprint))["i3"]
    assert saved == {**seen, **TWELVE, "say": "Which word is this?"}
    # The screen doesn't know what we made of it. Sending it again is still the same change.
    stand_in(check=breaks)  # Asking it would give 503.
    for again in (
        await change_from(parent_client, sprint, seen, **TWELVE),
        await change_from(parent_client, sprint, saved, say=None),
    ):
        assert (again.status_code, again.json()) == (200, first.json())


CHOICES = "Two answers are the same."


@pytest.mark.parametrize(
    ("changes", "reply"),
    [
        ({"choices": ["15", "15", "8"]}, {"detail": CHOICES}),
        ({"choices": ["15", "15\ufe0f", "8"]}, {"detail": CHOICES}),
        ({"answer": 3}, {"detail": "'answer' points at nothing."}),
        (
            {"ask": "5 × 3\u200b"},
            {"detail": "There's a hidden character in this. Type it again."},
        ),
        *(
            (it, {"detail": "Check what you entered and try again.", "fields": [field]})
            for it, field in [
                ({"ask": " "}, "ask"),
                ({"ask": "a" * 81}, "ask"),
                ({"why": None}, "why"),
                ({"why": "a" * 161}, "why"),
                ({"choices": ["15"]}, "choices"),
                ({"choices": ["15", ""]}, "choices"),
                ({"answer": "1"}, "answer"),
                ({"stars": 3}, "question"),
            ]
        ),
    ],
)
async def test_what_does_not_fit_is_refused_without_asking_the_checker(
    parent_client: AsyncClient, sprint: str, changes: dict[str, Any], reply: dict[str, Any]
) -> None:
    """There's no checker here, so asking it would give 503."""
    before = await items_of(parent_client, sprint)
    refused = await change(parent_client, sprint, **changes)
    assert (refused.status_code, refused.json()) == (422, reply)
    assert await items_of(parent_client, sprint) == before


@pytest.mark.parametrize(
    ("changes", "field"),
    [
        ({"ask": "Which?", "choices": ["(" * 90_000, "9", "25"], "answer": 0}, "choices"),
        ({"ask": "7" * 5_000}, "ask"),
        ({"ask": "Which?", "choices": ["7" * 5_000, "9", "25"], "answer": 0}, "choices"),
        ({"say": "7" * 5_000}, "say"),
    ],
)
async def test_a_text_of_any_length_never_keeps_the_server_busy(
    parent_client: AsyncClient, sprint: str, changes: dict[str, Any], field: str
) -> None:
    """Working out how 90,000 brackets are said took 37 seconds, and everybody waited."""
    question = (await items_of(parent_client, sprint))["i3"]
    began = monotonic()
    reply = await change_from(parent_client, sprint, question, **changes)
    assert monotonic() - began < 2
    assert (reply.status_code, reply.json().get("fields")) == (422, [field])


@pytest.mark.parametrize("body", [[], "x", 7, None])
async def test_a_question_has_fields(parent_client: AsyncClient, sprint: str, body: Any) -> None:
    reply = await parent_client.put(f"/api/games/{sprint}/items/i3", json=body)
    assert reply.status_code == 422


async def test_another_types_question_does_not_fit(parent_client: AsyncClient, sprint: str) -> None:
    seen = (await items_of(parent_client, sprint))["i3"]
    body = {"left": "1", "right": "2", "why": "Because.", "instead_of": seen}
    reply = await parent_client.put(f"/api/games/{sprint}/items/i3", json=body)
    assert (reply.status_code, reply.json()["fields"]) == (422, ["ask"])


async def test_what_is_not_there_or_not_theirs(
    parent_client: AsyncClient, strangers_client: AsyncClient, stand_in: UseParts, sprint: str
) -> None:
    question = (await items_of(parent_client, sprint))["i3"]
    new = {**question, "why": "Three fives.", "instead_of": question}
    reply = await parent_client.put(f"/api/games/{sprint}/items/i99", json=new)
    assert (reply.status_code, reply.json()["detail"]) == (404, "We can't find that question.")
    for client, game in ((strangers_client, sprint), (parent_client, str(UUID(int=7)))):
        reply = await client.put(f"/api/games/{game}/items/i3", json=new)
        assert (reply.status_code, reply.json()) == (404, NO_GAME)
    assert (await items_of(parent_client, sprint))["i3"] == question


CHANGED = "Someone changed this question a moment ago. Look again, then change it."


async def test_a_change_never_undoes_another_one_without_a_word(
    parent_client: AsyncClient, stand_in: UseParts, sprint: str
) -> None:
    """Both parents opened it, and one was first. The other must see that before they save."""
    seen = (await items_of(parent_client, sprint))["i3"]
    stand_in()
    assert (await change_from(parent_client, sprint, seen, why="Three fives.")).status_code == 200
    now = await items_of(parent_client, sprint)

    stand_in(check=breaks)  # Asking it would give 503.
    for changes in ({"why": "Five threes."}, {"why": " "}, {"ask": "5 × 4"}):
        late = await change_from(parent_client, sprint, seen, **changes)
        assert (late.status_code, late.json()) == (409, {"detail": CHANGED})
    assert await items_of(parent_client, sprint) == now

    stand_in()
    again = await change_from(parent_client, sprint, now["i3"], why="Five threes.")
    assert again.status_code == 200
    assert (await items_of(parent_client, sprint))["i3"]["why"] == "Five threes."


async def test_the_same_change_sent_twice_is_saved_once(
    parent_client: AsyncClient, stand_in: UseParts, sprint: str
) -> None:
    """The reply got lost, so the screen sends it again. Nobody else's change is in the way."""
    seen = (await items_of(parent_client, sprint))["i3"]
    new: dict[str, Any] = {"ask": "5 × 4", "choices": ["20", "9", "25"], "answer": 0}
    first = await change_from(parent_client, sprint, seen, **new)
    stand_in(check=breaks)
    second = await change_from(parent_client, sprint, seen, **new)
    assert (first.status_code, second.status_code) == (200, 200)
    assert first.json() == second.json()


@pytest.mark.parametrize("instead_of", [{}, {"instead_of": None}, {"instead_of": "5 × 3"}])
async def test_we_must_know_what_the_parent_saw(
    parent_client: AsyncClient, stand_in: UseParts, sprint: str, instead_of: dict[str, Any]
) -> None:
    before = await items_of(parent_client, sprint)
    body = {**before["i3"], "why": "Three fives.", **instead_of}
    reply = await parent_client.put(f"/api/games/{sprint}/items/i3", json=body)
    assert (reply.status_code, reply.json()["fields"]) == (422, ["instead_of"])
    assert await items_of(parent_client, sprint) == before


async def test_nothing_changed_needs_no_check(parent_client: AsyncClient, sprint: str) -> None:
    assert (await change(parent_client, sprint)).status_code == 200


async def never(changed: Changed) -> None:
    await asyncio.Event().wait()


async def breaks(changed: Changed) -> None:
    raise RuntimeError(f"Purple hats {changed}")


@pytest.mark.parametrize("check", [None, never, breaks])
async def test_what_we_cannot_check_is_not_saved(
    parent_client: AsyncClient,
    stand_in: UseParts,
    sprint: str,
    monkeypatch: pytest.MonkeyPatch,
    server_log: Callable[[], str],
    check: Any,
) -> None:
    """None is the real app without a key for ILMU."""
    monkeypatch.setattr(limits, "A_CHECK_TAKES_AT_MOST", timedelta(seconds=0.1))
    if check:
        stand_in(check=check)
    else:
        stand_in(check=wiring.get_parts().check)
    before = await items_of(parent_client, sprint)
    reply = await change(parent_client, sprint, why="Green socks.")
    assert reply.status_code == 503
    assert reply.json()["detail"].startswith("We can't check your change just now")
    assert await items_of(parent_client, sprint) == before
    assert "Green socks" not in server_log()


async def test_the_checker_gets_no_childs_name(
    parent_client: AsyncClient, kid: Kid, stand_in: UseParts, sprint: str
) -> None:
    """SAFE-4. A parent may write it in a question, but AI checks every question."""
    asked: list[Changed] = []

    async def check(changed: Changed) -> str | None:
        asked.append(changed)
        return None

    stand_in(check=check)
    reply = await change(parent_client, sprint, why="AINA's five threes.")
    assert reply.status_code == 422
    assert reply.json()["detail"].startswith("Leave your child's name out.")
    assert asked == []
    await change(parent_client, sprint, why="Five threes.")
    assert [(it.year, it.subject, it.question) for it in asked] == [(3, "maths", "i3")]


async def test_a_word_that_was_there_already_hides_no_other_name(
    parent_client: AsyncClient,
    kid: Kid,
    brother: Kid,
    stand_in: UseParts,
    sprint: str,
    db: AsyncSession,
) -> None:
    """The game may say "Danish". That's no reason to let "Aina" through."""
    before = f"{brother.nickname} pastries come in threes."
    game = (await parent_client.get(f"/api/games/{sprint}")).json()["content"]
    items = [{**it, "why": before} if it["id"] == "i3" else it for it in game["items"]]
    await db.execute(update(Game).values(content={**game, "items": items}))
    await db.commit()
    assert (await change(parent_client, sprint, why=f"Aina: {before}")).status_code == 422
    assert (await change(parent_client, sprint, why=f"Yes, {before}")).status_code == 200


async def test_a_word_that_was_there_already_is_no_name_in_disguise(
    parent_client: AsyncClient, stand_in: UseParts, sprint: str
) -> None:
    """The game is about roses. That's no reason to tell AI about a child called Rose."""
    before = "A rose and two roses."
    assert (await change(parent_client, sprint, why=before)).status_code == 200
    await add_child(parent_client, nickname="Rose")
    for name in ("Rose is 5. ", "ROSE: ", "Rose's: ", "Roses. "):
        reply = await change(parent_client, sprint, why=f"{name}{before}")
        assert reply.status_code == 422, name
        assert reply.json()["detail"].startswith("Leave your child's name out.")
    reply = await change(parent_client, sprint, why="Two roses and a rose make three.")
    assert reply.status_code == 200


async def test_an_older_game_that_is_shorter_can_be_changed(
    parent_client: AsyncClient, stand_in: UseParts, sprint: str, db: AsyncSession
) -> None:
    content = await db.scalar(select(Game.content))
    assert content
    short = {**content, "items": content["items"][:4]}
    await db.execute(update(Game).values(content=short))
    await db.commit()
    assert (await change(parent_client, sprint, why="Three fives.")).status_code == 200


async def test_a_round_that_was_started_before_still_counts(
    parent_client: AsyncClient, kids_client: AsyncClient, kid: Kid, stand_in: UseParts, sprint: str
) -> None:
    await share(parent_client, sprint, kid)
    round_id = str(UUID(int=8))
    await start(kids_client, sprint, round_id)
    await change(parent_client, sprint, why="Three fives.")
    assert (await finish(kids_client, round_id, tries_for(SPRINT))).json()["stars"] == 3


async def fine(changed: Changed) -> None:
    return None


class SlowCheck:
    """Lets the test do something else while a change is being checked."""

    def __init__(self, then: Checker = actor.check) -> None:
        self.here = asyncio.Event()
        self.go_on = asyncio.Event()
        self._then = then

    async def is_asked(self) -> None:
        async with asyncio.timeout(5):
            await self.here.wait()

    async def check(self, changed: Changed) -> str | None:
        self.here.set()
        await self.go_on.wait()
        return await self._then(changed)


async def test_two_parents_change_two_questions(
    parent_client: AsyncClient, stand_in: UseParts, sprint: str
) -> None:
    """Neither undoes the other."""
    slow = SlowCheck()
    stand_in(check=slow.check)
    first = asyncio.create_task(change(parent_client, sprint, "i3", why="Three fives."))
    await slow.is_asked()
    stand_in()
    assert (await change(parent_client, sprint, "i4", why="Seven tens.")).status_code == 200
    slow.go_on.set()
    assert (await first).status_code == 200
    after = await items_of(parent_client, sprint)
    assert (after["i3"]["why"], after["i4"]["why"]) == ("Three fives.", "Seven tens.")


async def test_two_changes_saved_at_the_same_moment(
    parent_client: AsyncClient, stand_in: UseParts, sprint: str, db: AsyncSession
) -> None:
    game = (await db.scalars(select(Game))).one()
    others = [
        {**it, "why": "Seven tens."} if it["id"] == "i4" else it for it in game.content["items"]
    ]
    game.content = {**game.content, "items": others}
    await db.flush()
    reply = await finish_first(db, change(parent_client, sprint, "i3", why="Three fives."))
    assert reply.status_code == 200
    after = await items_of(parent_client, sprint)
    assert (after["i3"]["why"], after["i4"]["why"]) == ("Three fives.", "Seven tens.")


async def test_two_parents_change_the_same_question(
    parent_client: AsyncClient, stand_in: UseParts, sprint: str
) -> None:
    slow = SlowCheck()
    stand_in(check=slow.check)
    first = asyncio.create_task(change(parent_client, sprint, why="Three fives."))
    await slow.is_asked()
    stand_in()
    assert (await change(parent_client, sprint, why="Five threes.")).status_code == 200
    slow.go_on.set()
    assert (await first).status_code == 409
    assert (await items_of(parent_client, sprint))["i3"]["why"] == "Five threes."


@pytest.mark.parametrize(
    ("title", "item", "new"),
    [
        (SPRINT, "i3", TWELVE),
        (SPRINT, "i3", {"why": "  Three fives. "}),
        ("Times table twins", "i1", {"left": "2 × 6"}),
    ],
)
async def test_the_same_change_twice_at_the_same_moment(
    parent_client: AsyncClient,
    stand_in: UseParts,
    parent: Family,
    title: str,
    item: str,
    new: dict[str, Any],
) -> None:
    """They tapped twice, or the screen got no reply and tried again. Nobody else changed it."""
    game = await new_game(parent, title)
    seen = (await items_of(parent_client, game))[item]
    slow = SlowCheck(fine)
    stand_in(check=slow.check)
    first = asyncio.create_task(change_from(parent_client, game, seen, **new))
    await slow.is_asked()
    stand_in(check=fine)
    second = await change_from(parent_client, game, seen, **new)
    slow.go_on.set()
    assert (second.status_code, (await first).status_code) == (200, 200)
    assert (await first).json() == second.json()
    assert (await items_of(parent_client, game))[item] != seen


async def test_two_changes_that_do_not_fit_together(
    parent_client: AsyncClient, stand_in: UseParts, parent: Family
) -> None:
    """Each is fine alone, but then two cards on one side would be the same."""
    twins = await new_game(parent, "Times table twins")
    slow = SlowCheck()
    stand_in(check=slow.check)
    first = asyncio.create_task(change(parent_client, twins, "i1", left="6 × 7", right="42"))
    await slow.is_asked()
    stand_in()
    second = await change(parent_client, twins, "i2", left="7 × 6", right="42")
    assert second.status_code == 200
    slow.go_on.set()
    reply = await first
    assert (reply.status_code, reply.json()["detail"]) == (422, "Two bottom halves are the same.")


HALF, SAME_HALF = {"left": "1/2", "right": "2/4"}, {"left": "0.5", "right": "5/10"}


async def test_two_pairs_that_are_each_right_but_not_together(
    parent_client: AsyncClient, stand_in: UseParts, two_tables: str
) -> None:
    """1/2 would go with 5/10 as well. Neither check saw the other pair."""
    slow = SlowCheck(fine)
    stand_in(check=slow.check)
    first = asyncio.create_task(change(parent_client, two_tables, "i1", **HALF))
    await slow.is_asked()
    stand_in(check=fine)
    assert (await change(parent_client, two_tables, "i2", **SAME_HALF)).status_code == 200
    slow.go_on.set()
    reply = await first
    assert (reply.status_code, reply.json()["detail"]) == (
        409,
        "Someone changed another pair a moment ago. Look again, then change yours.",
    )
    after = await items_of(parent_client, two_tables)
    assert (after["i1"]["left"], after["i2"]["left"]) == ("3 × 4", "0.5")


async def test_two_pairs_on_different_tables(
    parent_client: AsyncClient, stand_in: UseParts, two_tables: str
) -> None:
    """They never lie together, so both can be saved."""
    slow = SlowCheck(fine)
    stand_in(check=slow.check)
    first = asyncio.create_task(change(parent_client, two_tables, "i1", **HALF))
    await slow.is_asked()
    stand_in(check=fine)
    assert (await change(parent_client, two_tables, "i9", **SAME_HALF)).status_code == 200
    slow.go_on.set()
    assert (await first).status_code == 200


async def test_a_game_that_is_deleted_while_it_is_checked(
    parent_client: AsyncClient, stand_in: UseParts, sprint: str
) -> None:
    slow = SlowCheck()
    stand_in(check=slow.check)
    first = asyncio.create_task(change(parent_client, sprint, why="Three fives."))
    await slow.is_asked()
    assert (await parent_client.delete(f"/api/games/{sprint}")).status_code == 204
    slow.go_on.set()
    assert (await first).status_code == 404
