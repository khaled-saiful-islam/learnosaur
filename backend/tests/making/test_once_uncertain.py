"""Asked again and again, one of two checkers says yes in the end. So nobody asks again (GAME-4)."""

import asyncio
from random import Random
from typing import Any

import pytest

from app.games.content import SortContent, questions
from app.making import blind
from app.making.drafts import read_draft, traces
from app.making.make import CHECKERS
from app.making.parts import GameType, Made, Refused
from tests.making.test_two_checkers import (
    KEY,
    QUESTIONS,
    QUICK,
    Change,
    Sent,
    TwoModels,
    dropped,
    make,
    says,
)  # fmt: skip

FIRST, SECOND = CHECKERS


def in_round(ai: TwoModels, number: int, change: Change) -> Change:
    return lambda sent, reply: change(sent, reply) if len(ai.briefs) == number else reply


async def test_it_never_comes_back_into_the_same_game() -> None:
    """In our trial "A torch makes a shadow" was dropped, asked again, and then it was in."""
    ai = TwoModels(written=[QUICK | {"questions": QUESTIONS[:15]}, QUICK, QUICK])
    ai.changes[SECOND] = in_round(ai, 1, says("one cat?", []))
    result = await make(ai)
    assert isinstance(result, Made)
    assert "What is more than one cat?" not in {it.ask for it in questions(result.content)}  # type: ignore[union-attr]
    assert "What is more than one dog?" in {it.ask for it in questions(result.content)}  # type: ignore[union-attr]


async def test_the_writer_hears_that_it_cannot_come_back() -> None:
    first = QUICK | {"questions": QUESTIONS[:15]}
    ai = TwoModels(written=[first, first, QUICK])
    ai.changes[SECOND] = in_round(ai, 1, says("one cat?", []))
    assert isinstance(await make(ai), Made)
    again = [it for it in ai.briefs[2]["mistakes"] if "one cat?" in it]
    assert len(again) == 1
    assert "left out before" in again[0]
    twice = [it for it in ai.briefs[2]["mistakes"] if "one dog?" in it]
    assert len(twice) == 1
    assert "have this one already" in twice[0]


async def test_an_egg_never_moves_to_the_other_nest_and_back_into_the_game() -> None:
    """ "Shredding paper" was dropped from "can be undone", and came back in the other nest."""
    animals = ["cat", "dog", "hen", "cow", "pig", "ant", "bee", "owl", "bat"]
    things = ["cup", "pen", "bed", "map", "net", "pan", "pot"]

    def eggs(**nests: str) -> list[dict[str, str]]:
        return [
            {"text": it, "group": nests.get(it) or group, "why": "It is.", "goal": "3Xx.01"}
            for group, all_ in (("Animals", animals), ("Things", things))
            for it in all_
        ]

    sort = {"type": "sort", "title": "Two nests", "groups": ["Animals", "Things"]}
    more = [
        {"text": it, "group": "Things", "why": "It is.", "goal": "3Xx.01"}
        for it in ("lamp", "sock", "door", "desk", "fork")
    ]
    ai = TwoModels(
        {it["text"]: [it["group"]] for it in [*eggs(bat="Things"), *more]},
        [sort | {"questions": eggs()}, sort | {"questions": [*eggs(bat="Things")[8:9], *more]}],
    )
    result = await make(ai, "sort")
    assert isinstance(result, Made)
    assert isinstance(result.content, SortContent)
    texts = {it.text for it in result.content.items}
    assert "bat" not in texts
    assert "lamp" in texts


@pytest.mark.parametrize(
    ("type_", "one", "other", "is_the_same"),
    [
        (
            "quick",
            {"ask": "Is it a push?", "right": "Yes", "wrong": ["No"]},
            {"ask": "Is it a push?", "right": "No", "wrong": ["Yes"]},
            True,
        ),
        (
            "quick",
            {"ask": "What force is this?", "right": "a push", "wrong": ["a pull", "a kick"]},
            {"ask": "What force is this?", "right": "a push", "wrong": ["a pull", "a magnet"]},
            False,
        ),
        (
            "spot",
            {"ask": "Which?", "true": ["Ice is cold."], "slip": "A lamp has a shadow.", "fix": "A"},
            {"ask": "Which?", "true": ["Fire is hot."], "slip": "A lamp has a shadow.", "fix": "B"},
            True,
        ),
        (
            "order",
            {"ask": "Small to large", "cards": ["ant", "cat", "dog"]},
            {"ask": "Small to large", "cards": ["ant", "dog", "cat"]},
            True,
        ),
        ("match", {"left": "a key", "right": "metal"}, {"left": "a key", "right": "hard"}, False),
    ],
)
def test_what_counts_as_the_same(
    type_: GameType, one: dict[str, Any], other: dict[str, Any], is_the_same: bool
) -> None:
    asked = [it | {"why": "So.", "goal": "3Xx.01"} for it in (one, other)]
    said = {"type": type_, "title": "Two", "questions": asked}
    draft = read_draft(said, type_, ["3Xx.01"], Random(5), "science")  # noqa: S311
    assert draft
    first, second = (traces(it) for it in draft.questions)
    assert bool(first & second) == is_the_same


async def test_if_half_is_uncertain_the_idea_is_wrong() -> None:
    """Of many like "a lamp makes a shadow", most were dropped. The others were just as wrong."""
    unclear = [it["ask"] for it in QUESTIONS[:8]]
    more = [it | {"ask": it["ask"].replace("more", "just more")} for it in QUESTIONS]
    key = {it["ask"]: [it["right"]] for it in [*QUESTIONS, *more]}
    ai = TwoModels(key, [QUICK | {"questions": QUESTIONS[:16]}, QUICK | {"questions": more}])
    seen: list[tuple[str, Any]] = []

    def unsure(sent: Sent, reply: dict[str, Any]) -> dict[str, Any]:
        for it in unclear:
            reply = says(it, [])(sent, reply)
        return reply

    ai.changes[FIRST] = unsure
    result = await make(ai, seen=seen)
    assert isinstance(result, Made)
    assert all("just more" in it.ask for it in questions(result.content))  # type: ignore[union-attr]
    assert len(dropped(seen)) == 16
    said = ai.briefs[1]["mistakes"]
    assert "so we used none" in said[0]
    assert "already_have" not in ai.briefs[1] or not ai.briefs[1]["already_have"]


async def test_less_than_half_is_only_those() -> None:
    ai = TwoModels(written=[QUICK | {"questions": QUESTIONS[:16]}, QUICK])
    seen: list[tuple[str, Any]] = []
    ai.changes[FIRST] = in_round(ai, 1, says("one cat?", []))
    assert isinstance(await make(ai, seen=seen), Made)
    assert len(ai.briefs[1]["already_have"]) == 15


async def test_the_second_try_is_shorter(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(blind, "_SECOND_TRY_SECONDS", 0.05)
    ai = TwoModels()
    ai.changes[FIRST] = lambda sent, reply: reply if len(sent["questions"]) <= 3 else {}
    never = asyncio.Event()
    really = ai.__call__

    async def stuck(model: str, system: str, user: str, **how: Any) -> Any:
        is_small = "Nobody tells you" in system and user.count('"ask"') <= 3
        if model == FIRST and is_small and "one key?" in user:
            await never.wait()
        return await really(model, system, user, **how)

    more = [QUESTIONS[0] | {"ask": f"What is more than one {it}?"} for it in ("sun", "log", "bin")]
    ai.key = KEY | {it["ask"]: [it["right"]] for it in more}  # type: ignore[operator]
    ai.written = [QUICK, QUICK | {"questions": more}]
    async with asyncio.timeout(5):
        result = await make(stuck)  # type: ignore[arg-type]
    assert not isinstance(result, Refused)
    assert isinstance(result, Made)
    assert "What is more than one key?" not in {it.ask for it in questions(result.content)}  # type: ignore[union-attr]
