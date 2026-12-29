"""What code still knows for certain outside Maths: a clear mistake is never asked (GAME-4)."""

from dataclasses import replace
from random import Random
from typing import Any

import pytest

from app.games.content import OrderItem
from app.making.check import Checked, check
from app.making.checkers import Checkers
from app.making.drafts import Draft
from app.making.ilmu import Answer
from app.values import Subject
from tests.making.blind import answers, key_of
from tests.making.right_elsewhere import ABC, match, order, quick, sort, spot


async def checked(
    draft: Draft, *, title_is_fine: bool = True, right: Draft | None = None
) -> tuple[Checked, list[Any]]:
    """By models that say whatever the writer said, so only code can find a mistake. With `right`
    they say what's in there."""
    key, asked = key_of(right or draft), list[Any]()

    async def solve(_: str, sent: dict[str, Any]) -> Answer:
        asked.append(sent)
        return Answer(answers(sent, key), 1)

    async def read(_: str, sent: dict[str, Any]) -> Answer:
        faults = {} if title_is_fine else {"title": "untrue: these aren't"}
        return Answer(
            {"steps": dict.fromkeys(sent["questions"], "Fine."), "hurts": {}, "faults": faults}, 1
        )

    return await check(draft, {}, Checkers(read, (solve, solve)), Random(5)), asked  # noqa: S311


@pytest.mark.parametrize(
    "draft",
    [
        quick("science", ("How many mm are in 2 cm?", ["200", "20", "2"])),
        quick("science", ("How long is a film?", ["2 h 30 min", "150 min", "3 h"])),
        quick("computing", ("What is 3 + 4?", ["8", "7", "34"])),
        spot("science", "Which is wrong?", ("2 + 2 = 4", "2 + 2 = 5", ["3 + 3 = 6"])),
        sort("science", "How long?", {"Longer than 1 m": ["5 cm"], "Shorter than 1 m": ["2 cm"]}),
        order("english", (ABC, ["Polish", "polish", "queen"])),
        order("humanities", ("Start with Friday", ["Sunday", "Friday", "Saturday"])),
        quick("science", ("What is it?", ["a", "b", "c"]), why="It's 7 + 5 = 13."),
        match("english", "Pairs", {"cat": "cat", "a": "A", "b": "B", "c": "C", "d": "D"}),
        sort("english", "Which?", {"A noun": ["a noun like cat"], "A verb": ["run", "go"]}),
    ],
    ids=lambda it: f"{it.subject} {it.type}: {it.questions[0].id} {it.title}",
)
async def test_a_clear_mistake_is_dropped(draft: Draft) -> None:
    result, asked = await checked(draft)
    assert draft.questions[0].id in {it.id for _, it in result.dropped}
    assert not any("cat like" in str(it) for it in asked)


@pytest.mark.parametrize("subject", ["english", "science", "computing", "humanities"])
async def test_a_wrong_order_is_put_right(subject: Subject) -> None:
    draft = order(
        subject,
        (ABC, ["cat", "ant", "bee"]),
        ("Start with the last word in the alphabet", ["June", "May", "April"]),
        ("Shortest first", ["1 m", "5 mm", "2 cm"]),
    )
    right = [("ant", "bee", "cat"), ("May", "June", "April"), ("5 mm", "2 cm", "1 m")]
    if subject == "english":  # There "shortest" may be about the letters.
        draft, right = draft.only(draft.questions[:2]), right[:2]
    put_right = replace(
        draft,
        questions=tuple(
            it.model_copy(update={"cards": cards})
            for it, cards in zip(draft.questions, right, strict=True)
        ),
    )
    result, asked = await checked(draft, right=put_right)
    # Both models have looked at them too.
    assert len(asked) == 2
    cards = [it.cards for it in result.draft.questions if isinstance(it, OrderItem)]
    assert cards == right


async def test_the_writer_hears_how_to_ask_for_an_order() -> None:
    result, _ = await checked(order("english", (ABC, ["Polish", "polish", "queen"])))
    assert "alphabetical order" in result.dropped[0][0]


async def test_pairs_go_with_a_title_we_cannot_use() -> None:
    """ "Hot" goes with "cold" only because the title says "Opposites"."""
    draft = match(
        "english", "Opposites", {"hot": "cold", "big": "small", "in": "out", "up": "down"}
    )
    result, _ = await checked(draft, title_is_fine=False)
    assert not result.draft.questions
    assert all("title" in why for why, _ in result.dropped)


@pytest.mark.parametrize(
    ("why", "is_fine"),
    [
        ("3 + 5 = 9 is false.", True),
        ("The robot says 2 + 2 = 5. That's wrong.", False),
        ("2 + 2 = 5 isn't true, so it stops.", True),
        ("2 + 2 = 5 is never true.", True),
        ("Is 4 + 1 = 6? No, so it goes left.", True),
        ("Is 4 + 1 = 6? Yes, so it goes left.", False),
        ("Is it wet? No. And 4 + 1 = 6.", False),
        ("2 + 2 = 5, so it stops.", False),
        ("It's false. 2 + 2 = 5.", False),
        ("2.5 + 2 = 5 is wrong.", True),
        ("1 + 1 = 10 in binary.", True),
    ],
)
async def test_a_sum_that_is_said_to_be_false(why: str, is_fine: bool) -> None:
    result, _ = await checked(quick("computing", ("What now?", ["stop", "go", "turn"]), why=why))
    assert (result.dropped == ()) is is_fine
