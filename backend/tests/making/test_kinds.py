"""Each subject offers only the kinds of game that suit it (MAKE-8, D-30).

Only the first test looks at our own table. In all others every subject has all five kinds
(`conftest.py`), and a test that needs fewer says so itself. So the table can change freely.
"""

import json
from collections.abc import Callable
from dataclasses import replace
from pathlib import Path
from random import Random
from typing import Any, get_args

import pytest
from httpx import AsyncClient, Response
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.making.ilmu import Answer
from app.making.kinds import KINDS
from app.making.make import WRITER, GameMaker
from app.making.models import Build
from app.making.parts import Failed, GameType, Goal, Made, Refused, Understood, Wish
from app.making.prompts import prompts_for
from app.making.running import FAILED
from app.values import Subject
from tests.helpers import Kid, my_games, play, share
from tests.making import stand_in as actor
from tests.making.builds import (
    STOMP,
    Now,
    UseParts,
    all_over,
    build,
    how_it_goes,
    left,
    made_game,
    outcome,
    wish,
)
from tests.making.test_changing import change
from tests.making.test_two_checkers import KEY, NOUNS, PLURALS, QUESTIONS, QUICK, TwoModels
from tests.syllabus.dinosaur import BONES, STOMPS, load_files, small, syllabus

OURS = dict(KINDS)
"""As it's in the app. This line runs before any test has changed it."""
ALL: tuple[GameType, ...] = get_args(GameType)
SUBJECTS: tuple[Subject, ...] = get_args(Subject)

type Offer = Callable[..., None]


@pytest.fixture
def offer(monkeypatch: pytest.MonkeyPatch) -> Offer:
    """Say which kinds one subject has, in this test only."""

    def only(subject: Subject, *kinds: GameType) -> None:
        monkeypatch.setitem(KINDS, subject, kinds)

    return only


@pytest.fixture
async def science_list(tmp_path: Path) -> None:
    """Dinosaur School teaches Maths and Science."""
    await load_files(tmp_path, dino=syllabus(), science=small(STOMPS, BONES, subject="science"))


@pytest.mark.parametrize("subject", SUBJECTS)
def test_our_table_has_enough_for_every_subject(subject: Subject) -> None:
    kinds = OURS[subject]
    assert len(kinds) >= 2
    # Each of them once, and in the order in which the writer always got them.
    assert list(kinds) == [it for it in ALL if it in kinds]


# What a parent is told


async def test_a_parent_hears_which_kinds_each_offered_subject_has(
    parent_client: AsyncClient, science_list: None, offer: Offer
) -> None:
    """Exactly what the screens are built against. The other subjects aren't named."""
    offer("science", "match", "quick")
    offer("english", "sort", "order")
    reply = await parent_client.get("/api/syllabus")
    assert reply.status_code == 200
    assert reply.json() == {
        "subjects": ["maths", "science"],
        "kinds": {
            "maths": ["sort", "match", "order", "spot", "quick"],
            "science": ["match", "quick"],
        },
    }


# What a parent can ask for


async def nobody(*_: Any) -> Any:
    raise AssertionError("This would have cost tokens.")


async def test_a_kind_that_the_subject_does_not_have_is_refused_and_costs_nothing(
    parent_client: AsyncClient,
    science_list: None,
    stand_in: UseParts,
    offer: Offer,
    db: AsyncSession,
) -> None:
    offer("science", "sort", "match", "order", "quick")
    asked: list[Wish] = []

    async def read(wish: Wish, offered: tuple[Goal, ...]) -> Understood | Refused | Failed:
        asked.append(wish)
        return await actor.read(wish, offered)

    stand_in(read=read, make=nobody)
    for more in ({"goals": [STOMP]}, {"goals": [], "prompt": "Bones"}):
        reply = await build(parent_client, subject="science", type="spot", **more)
        assert (reply.status_code, reply.json()) == (
            422,
            {"detail": "Check what you entered and try again.", "fields": ["type"]},
        )
    await all_over()
    assert asked == []
    assert await db.scalar(select(func.count()).select_from(Build)) == 0
    assert await left(parent_client) == 10


async def test_only_that_subject_is_without_it(
    parent_client: AsyncClient, science_list: None, stand_in: UseParts, offer: Offer
) -> None:
    offer("science", "match", "quick")
    for asked in (
        {"subject": "maths", "type": "spot"},
        {"subject": "science", "type": "quick"},
        {"subject": "science", "type": None},
    ):
        assert await made_game(parent_client, **asked)


async def test_a_reply_that_got_lost_is_still_found(
    parent_client: AsyncClient, science_list: None, stand_in: UseParts, offer: Offer
) -> None:
    """The page asks for the same game once more, and meanwhile the kind was taken away."""
    asked = wish(subject="science", type="spot")

    async def ask() -> Response:
        return await parent_client.post("/api/builds", json=asked)

    assert (await ask()).status_code == 201
    await all_over()
    offer("science", "match", "quick")
    again = await ask()
    assert (again.status_code, again.json()["step"]) == (200, "ready")
    assert (await how_it_goes(parent_client, asked["id"]))["game_id"]


# What the writer is told, and what we use of it

OTHER = Goal("3Xx.02", "Read more than one", "Words")
SLIPS: dict[str, Any] = {
    "type": "spot",
    "title": "Find the slip",
    "questions": [
        {
            "ask": "Which one is wrong?",
            "true": [f"Three {it}s."],
            "slip": f"Two {it}.",
            "fix": f"Two {it}s.",
            "why": f"Add an s, as in {it}land.",
            "goal": PLURALS.code,
        }
        for it in NOUNS
    ],
}
BOTH_KEYS = dict(KEY) | {
    " ".join(sorted([*it["true"], it["slip"], it["fix"]])): [it["slip"]]
    for it in SLIPS["questions"]
}
FEW = QUICK | {"questions": QUESTIONS[:4]}


class Models(TwoModels):
    """They also keep what the writer was told, round by round."""

    def __init__(self, *args: Any) -> None:
        super().__init__(*args)
        self.told: list[str] = []

    async def __call__(
        self, model: str, system: str, user: str, *, most_tokens: int, patience: float
    ) -> Answer:
        if model == WRITER:
            self.told.append(system)
        return await super().__call__(
            model, system, user, most_tokens=most_tokens, patience=patience
        )


async def make(
    ai: Models, subject: Subject = "science", type_: GameType | None = None, *more: Goal
) -> Made | Refused | Failed:
    async def now(_: str) -> None: ...

    asked = Wish(3, subject, "medium", type_, (PLURALS, *more), "Animals")
    return await GameMaker(ai, rng=Random(5))(asked, now)  # noqa: S311


def about(subject: Subject, *kinds: GameType) -> str:
    """The writer's whole instructions, with these games to choose from"""
    prompts = prompts_for(subject)
    return "\n\n".join([prompts.write, *(prompts.kinds[it] for it in kinds)])


@pytest.mark.parametrize("subject", ["maths", "english"])
async def test_with_all_five_the_writer_is_sent_what_it_always_was(subject: Subject) -> None:
    """To the letter. Every number of our Maths and English trials belongs to it, but for how many
    questions it's asked for: twelve, and five to spare (D-32)."""
    one, two = Models(), Models()
    await make(one, subject)
    await make(two, subject, None, OTHER)
    assert one.told[0] == two.told[0] == about(subject, *ALL)
    assert list(one.briefs[0]["questions"].items()) == [
        ("sort", 17),
        ("match", 17),
        ("order", 17),
        ("spot", 17),
        ("quick", 17),
    ]
    assert one.briefs[0]["choose"] == "the game that suits the goals best"
    assert two.briefs[0]["choose"] == (
        "a game that can practise every one of the goals. In `quick`, nearly every goal can be"
    )


async def test_the_writer_is_told_only_what_the_subject_has(offer: Offer) -> None:
    offer("science", "match", "quick")
    ai = Models()
    result = await make(ai)
    assert isinstance(result, Made)
    assert result.content.type == "quick"
    assert ai.told == [about("science", "match", "quick")]
    assert ai.briefs[0]["questions"].keys() == {"match", "quick"}


async def test_it_hears_how_many_each_goal_needs_only_for_those(offer: Offer) -> None:
    offer("science", "match", "quick")
    ai = Models()
    await make(ai, "science", None, OTHER)
    assert ai.briefs[0]["at_least"].keys() == {"match", "quick"}


async def test_a_game_that_the_subject_does_not_have_is_no_example(offer: Offer) -> None:
    offer("science", "sort", "match")
    ai = Models(KEY, [{}] * 3)
    await make(ai, "science", None, OTHER)
    assert ai.briefs[0]["choose"] == "a game that can practise every one of the goals"
    assert "quick" not in json.dumps(ai.briefs)


async def test_a_draft_of_another_kind_is_not_used(offer: Offer) -> None:
    """Good questions, and still not for this subject. Nobody spends tokens on checking them."""
    ai = Models(BOTH_KEYS, [SLIPS])
    allowed = await make(ai)
    assert isinstance(allowed, Made)
    assert allowed.content.type == "spot"

    offer("science", "match", "quick")
    ai = Models(BOTH_KEYS, [SLIPS, QUICK])
    result = await make(ai)
    assert isinstance(result, Made)
    assert result.content.type == "quick"
    assert len(ai.briefs) == 2
    assert "Two cat." not in json.dumps([sent for _, sent in ai.solving])


async def test_if_one_does_not_work_out_the_other_one_is_left(offer: Offer) -> None:
    offer("science", "match", "quick")
    ai = Models(KEY, [FEW, {}, {}])
    await make(ai)
    second = ai.briefs[1]
    assert "choose" not in second
    assert isinstance(second["questions"], int)
    assert ai.told[1] == about("science", "match")


async def test_a_trial_can_still_ask_for_it(offer: Offer) -> None:
    """How else would we find out that it works by now? Only a parent can't."""
    offer("science", "match", "quick")
    ai = Models(BOTH_KEYS, [SLIPS])
    result = await make(ai, "science", "spot")
    assert isinstance(result, Made)
    assert result.content.type == "spot"


async def test_whatever_makes_the_game_it_is_never_stored_as_another_kind(
    parent_client: AsyncClient, science_list: None, stand_in: UseParts, offer: Offer
) -> None:
    offer("science", "match", "quick")

    async def slips(wish: Wish, now: Now) -> Made | Refused | Failed:
        return await actor.make(replace(wish, type="spot"), now)

    stand_in(make=slips)
    it = await outcome(parent_client, subject="science", type=None)
    assert (it["step"], it["problem"]) == ("failed", FAILED)
    assert await left(parent_client) == 10


async def test_the_stand_in_makes_a_kind_that_the_subject_has(
    parent_client: AsyncClient, science_list: None, stand_in: UseParts, offer: Offer
) -> None:
    offer("science", "order", "quick")
    game = await made_game(parent_client, subject="science", type=None)
    assert (await parent_client.get(f"/api/games/{game}")).json()["type"] == "order"


# What's there already


async def test_a_game_from_before_still_does_everything(
    parent_client: AsyncClient,
    kids_client: AsyncClient,
    science_list: None,
    stand_in: UseParts,
    kid: Kid,
    offer: Offer,
) -> None:
    game = await made_game(parent_client, subject="science", type="spot")
    offer("science", "match", "quick")

    opened = await parent_client.get(f"/api/games/{game}")
    assert (opened.status_code, opened.json()["type"]) == (200, "spot")
    [listed] = (await parent_client.get("/api/games")).json()
    assert (listed["id"], listed["type"]) == (game, "spot")

    changed = await change(parent_client, game, why="Count on your fingers.")
    assert changed.status_code == 200, changed.text
    whys = {it["id"]: it["why"] for it in changed.json()["content"]["items"]}
    assert whys["i3"] == "Count on your fingers."

    assert (await share(parent_client, game, kid)).status_code == 200
    assert [it["id"] for it in await my_games(kids_client)] == [game]
    reply = await play(kids_client, game)
    assert (reply.status_code, reply.json()["stars"]) == (200, 3)
