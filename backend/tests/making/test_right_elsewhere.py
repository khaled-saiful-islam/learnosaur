"""Outside Maths, code may not take what's right for wrong (GAME-4)."""

from dataclasses import replace
from random import Random
from typing import Any

import pytest

from app.making.check import Checked, check
from app.making.checkers import Checkers
from app.making.drafts import Draft
from app.making.ilmu import Answer
from tests.making.blind import answers, key_of
from tests.making.right_elsewhere import COMPUTING, ENGLISH, RIGHT, SCIENCE


def name(draft: Draft) -> str:
    return f"{draft.subject}: {draft.title} ({draft.type})"


async def checked(draft: Draft) -> Checked:
    """By models that always say what's right"""
    key = key_of(draft)

    async def solve(_: str, sent: dict[str, Any]) -> Answer:
        return Answer(answers(sent, key), 1)

    async def read(_: str, sent: dict[str, Any]) -> Answer:
        return Answer(
            {"steps": dict.fromkeys(sent["questions"], "Fine."), "hurts": {}, "faults": {}}, 1
        )

    return await check(draft, {"year": 6, "goals": []}, Checkers(read, (solve, solve)), Random(5))  # noqa: S311


@pytest.mark.parametrize("draft", RIGHT, ids=name)
async def test_nothing_that_is_right_is_lost(draft: Draft) -> None:
    result = await checked(draft)
    assert result.dropped == ()
    assert {it.id for it in result.draft.questions} == {it.id for it in draft.questions}


def test_there_are_enough_of_each() -> None:
    for games in (ENGLISH, COMPUTING, SCIENCE):
        assert sum(len(it.questions) for it in games) >= 30


async def test_the_rules_for_maths_would_lose_many_of_them() -> None:
    """Otherwise these questions would prove nothing."""
    results = [await checked(replace(it, subject="maths")) for it in RIGHT]
    assert sum(len(it.dropped) for it in results) >= 15
