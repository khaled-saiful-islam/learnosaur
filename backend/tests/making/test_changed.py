"""Checking a question that a parent changed (GAME-4, GAME-8)."""

import json
from typing import Any

import pytest

from app.games.content import GameContent, check_changed
from app.making.changed import ChangeChecker
from app.making.ilmu import Answer, NoAnswerError
from app.making.parts import Changed
from app.values import Subject

FINE: dict[str, Any] = {"steps": {"1": "6 × 8 = 48"}, "faults": {}}


def quick(**changes: Any) -> GameContent:
    asked = [
        {
            "id": f"i{n}",
            "ask": f"6 × {n}",
            "choices": [str(6 * n), "1"],
            "answer": 0,
            "why": "Count.",
        }
        for n in range(1, 21)
    ]
    asked[7] |= changes
    return check_changed({"type": "quick", "items": asked})


def match(left: str, right: str) -> GameContent:
    pairs = [
        {"id": f"i{n}", "left": f"6 × {n}", "right": str(6 * n), "why": "Count."}
        for n in range(1, 17)
    ]
    pairs[7] |= {"left": left, "right": right}
    return check_changed({"type": "match", "pairs": pairs})


async def check(
    content: GameContent,
    *,
    read: Any = FINE,
    solve: Any = None,
    question: str = "i8",
    title: str = "Dino eggs",
    subject: Subject = "maths",
) -> tuple[str | None, list[dict[str, Any]]]:
    asked = []

    async def ask(
        model: str, system: str, user: str, *, most_tokens: int, patience: float
    ) -> Answer:
        asked.append(json.loads(user))
        reply = solve if "Nobody tells you" in system else read
        reply = reply(asked[-1]) if callable(reply) else reply
        if reply is None:
            raise NoAnswerError("late")
        return Answer(reply, 10)

    return await ChangeChecker(ask)(Changed(3, subject, title, content, question)), asked


async def test_a_right_change_is_fine() -> None:
    problem, asked = await check(quick(ask="7 × 8", choices=["54", "56"], answer=1))
    assert problem is None
    # Only this question is read again, not the other nineteen.
    assert len(asked) == 1
    assert len(asked[0]["questions"]) == 1


@pytest.mark.parametrize(
    ("changes", "says"),
    [
        ({"ask": "7 × 8", "choices": ["54", "56"], "answer": 0}, "The right answer is 56."),
        ({"ask": "7 × 8", "choices": ["54", "55"], "answer": 0}, "None of these answers is right."),
        ({"ask": "1/2 = ?", "choices": ["2/4", "50%"], "answer": 0}, "More than one of these"),
        (
            {"ask": "How long is the film?", "choices": ["1 h 90 min", "2 h 30 min"], "answer": 1},
            "More than one of these",
        ),
        ({"why": "6 × 8 = 46."}, "sum in the reason"),
        ({"why": "A month has 4 weeks."}, "longer than 4 weeks"),
    ],
)
async def test_a_wrong_change_says_what_is_wrong(changes: dict[str, Any], says: str) -> None:
    problem, asked = await check(quick(**changes))
    assert problem
    assert says in problem
    assert not asked


async def test_a_reason_that_miscounts_letters_says_so() -> None:
    why = "The word 'occasion' has two 's's."
    content = quick(ask="Which is right?", choices=["occasion", "ocassion"], answer=0, why=why)
    problem, asked = await check(content, subject="english")
    assert problem
    assert "about the letters" in problem
    assert not asked


def order(ask: str, *cards: str) -> GameContent:
    items = [
        {"id": f"i{n}", "ask": "Smallest first", "cards": [str(n), "50", "60"], "why": "Count."}
        for n in range(1, 13)
    ]
    items[7] |= {"ask": ask, "cards": list(cards)}
    return check_changed({"type": "order", "items": items})


@pytest.mark.parametrize(
    ("ask", "cards", "says"),
    [
        (
            "Smallest first",
            ("January", "February", "March"),
            'Days and months have no size. Write where to start, such as "Start with Monday".',
        ),
        (
            "Start with Friday",
            ("Saturday", "Friday", "Sunday"),
            "This isn't the right order, or two plates are worth the same.",
        ),
        (
            "Smallest first",
            ("9", "7", "8"),
            "This isn't the right order, or two plates are worth the same.",
        ),
    ],
)
async def test_a_wrong_order_says_whether_it_is_the_words(
    ask: str, cards: tuple[str, ...], says: str
) -> None:
    assert (await check(order(ask, *cards)))[0] == says


async def test_a_pair_that_fits_another_one_too() -> None:
    assert (await check(match("7 × 8", "56")))[0] is None
    problem, _ = await check(match("2 × 3", "six"))
    assert problem
    assert "another pair" in problem
    problem, _ = await check(match("7 × 8", "55"))
    assert problem == "These two don't belong together."


@pytest.mark.parametrize(
    ("left", "right", "says"),
    [
        ("4 + ?", "7", 'Nothing says what goes in the gap. Write all of it, such as "6 + ? = 10".'),
        ("a nest", "a nest", "These two are the same, so there's nothing to work out."),
    ],
)
async def test_a_pair_that_nobody_can_join(left: str, right: str, says: str) -> None:
    problem, asked = await check(match(left, right))
    assert (problem, asked) == (says, [])


async def test_two_numbers_belong_together_if_the_title_says_how() -> None:
    pairs = [
        {"id": f"i{n}", "left": str(100 * n + 7 * n % 40), "right": str(100 * n), "why": "Tens."}
        for n in range(1, 17)
    ]
    rounding = check_changed({"type": "match", "pairs": pairs})
    problem, asked = await check(rounding, title="Two that belong")
    assert (problem, asked) == ("Nothing in this game says why these two belong together.", [])

    def solve(sent: dict[str, Any]) -> dict[str, Any]:
        letters = {text: letter for letter, text in sent["choices"].items()}
        right = {n: str(int(it.split('"')[1]) // 100 * 100) for n, it in sent["questions"].items()}
        return {n: {"right": [letters[it]]} for n, it in right.items()}

    problem, asked = await check(rounding, title="Round to 100", solve=solve)
    assert problem is None
    assert "Round to 100" in {it.get("title") for it in asked}


async def test_a_question_with_a_gap_that_could_be_anything() -> None:
    problem, asked = await check(quick(ask="4 + ?", choices=["6", "5"], answer=0))
    assert problem
    assert problem.startswith("Nothing says what goes in the gap.")
    assert not asked


async def test_a_pyramid_needs_its_base() -> None:
    ask = "How many corners does a pyramid have?"
    problem, asked = await check(quick(ask=ask, choices=["5", "4"], answer=0))
    assert problem
    assert "square pyramid" in problem
    assert not asked


async def test_a_pair_on_another_table_is_not_in_the_way() -> None:
    first, second = match("7 × 8", "56"), [("6 × 1", "six"), ("2 × 1", "2"), ("3 × 1", "3")]
    pairs = [*first.model_dump()["pairs"][:12]]
    for n, (left, right) in enumerate([*second, ("4 × 1", "4")], 20):
        pairs.append({"id": f"i{n}", "left": left, "right": right, "why": "Count.", "table": 2})
    content = check_changed({"type": "match", "pairs": pairs})
    ask_nothing = await check(content, question="i20")
    assert ask_nothing[0] is None


async def test_what_code_cannot_read_may_fit_another_pair() -> None:
    changed = match("days in a week", "a lucky number")
    others = {"6 × 1": "6", "days in a week": "a lucky number"}

    def solve(sent: dict[str, Any]) -> dict[str, Any]:
        letters = {text: letter for letter, text in sent["choices"].items()}
        return {
            n: {"right": [letters[others[left]]] if (left := it.split('"')[1]) in others else []}
            for n, it in sent["questions"].items()
        }

    assert (await check(changed, solve=solve))[0] is None
    others["6 × 1"] = "a lucky number"
    problem, _ = await check(changed, solve=solve)
    assert problem
    assert "another pair" in problem


async def test_what_code_cannot_read_is_answered_blind() -> None:
    changed = quick(ask="How many legs have 8 ants?", choices=["48", "64"], answer=0)
    assert (await check(changed, solve={"1": {"right": ["A"]}}))[0] is None
    problem, _ = await check(changed, solve={"1": {"right": ["B"]}})
    assert problem
    assert "check" in problem.lower()


@pytest.mark.parametrize(
    ("fault", "says"),
    [
        ("untrue: 6 is odd", "isn't true"),
        ("confusing: two questions", "understand"),
        ("too hard: roots", "Year 3"),
        ("unsuitable: beer", "children's game"),
        ("something new", "isn't quite right"),
    ],
)
async def test_a_fault_in_the_words_is_told_in_our_words(fault: str, says: str) -> None:
    problem, _ = await check(quick(), read=FINE | {"faults": {"1": fault}})
    assert problem
    assert says in problem
    assert fault.split(": ")[-1] not in problem


async def test_a_fault_is_found_however_its_question_is_named() -> None:
    problem, _ = await check(quick(), read=FINE | {"faults": {"Question 1": "untrue: 6 is odd"}})
    assert problem


async def test_what_is_read_aloud_is_checked_too() -> None:
    # A young child hears this in place of the question.
    _, asked = await check(quick(say="What is 2 + 2?"))
    assert asked[-1]["questions"]["1"]["read aloud"] == "What is 2 + 2?"


async def test_a_parent_may_ask_about_something_else() -> None:
    problem, _ = await check(quick(), read=FINE | {"faults": {"1": "off topic: about cats"}})
    assert problem is None


@pytest.mark.parametrize(
    "read",
    [
        None,
        {},
        {"faults": {}},
        FINE | {"faults": "none"},
        FINE | {"steps": {}},
        # It found something, but we can't tell where.
        FINE | {"faults": {"i8": "untrue: 6 is odd"}},
        FINE | {"faults": {"the reason": "untrue: 6 is odd"}},
    ],
)
async def test_if_nobody_can_tell_nothing_is_saved(read: Any) -> None:
    with pytest.raises(NoAnswerError):
        await check(quick(), read=read)
