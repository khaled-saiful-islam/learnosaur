"""A game practises every goal its parent picked (MAKE-12, CURR-10)."""

from collections import Counter
from dataclasses import replace
from random import Random
from typing import Any

import pytest

from app.games.content import MOST_QUESTIONS, MatchContent, least_questions, questions
from app.making.drafts import read_draft
from app.making.ilmu import NoAnswerError
from app.making.make import GameMaker
from app.making.parts import Failed, GameType, Goal, Made, Refused, Wish
from app.making.shares import at_most, fewest_each, missing
from tests.making.test_make import GOOD, FakeAi, a_quick, make, times

TABLES = Goal("A", "Know the times tables", "Whole numbers")
ADDING = Goal("B", "Add numbers up to 100", "Whole numbers")
HALVES = Goal("C", "Find half of an amount", "Fractions")
ALL = (TABLES, ADDING, HALVES)


def a_wish(type_: GameType | None = "quick", goals: tuple[Goal, ...] = ALL, **more: Any) -> Wish:
    return Wish(3, "maths", "medium", type_, goals, "", **more)


def asked(goal: Goal, count: int, start: int = 0) -> list[dict[str, Any]]:
    """Good questions for one goal, all different"""
    many: dict[str, list[dict[str, Any]]] = {
        "A": [it | {"goal": "A"} for it in GOOD],
        "B": [
            times(1, 1, ask=f"{n} + 9", right=str(n + 9), wrong=[str(n + 8), str(n + 11)])
            | {"why": f"{n} + 10 is {n + 10}, and 1 less.", "goal": "B"}
            for n in range(20, 60)
        ],
        "C": [
            times(1, 1, ask=f"Half of {2 * n}", right=str(n), wrong=[str(n + 1), str(n - 1)])
            | {"why": f"{n} + {n} = {2 * n}.", "goal": "C"}
            for n in range(20, 60)
        ],
    }
    return many[goal.code][start : start + count]


def a_match(*asked: list[dict[str, Any]]) -> dict[str, Any]:
    pairs = [
        {"left": it["ask"], "right": it["right"], "why": it["why"], "goal": it["goal"]}
        for its in asked
        for it in its
    ]
    return {"type": "match", "title": "Pairs", "questions": pairs}


def shares(result: Made | Refused | Failed) -> dict[str | None, int]:
    assert isinstance(result, Made), result
    return dict(Counter(it.goal for it in questions(result.content)))


@pytest.mark.parametrize(
    ("least", "goals", "each"),
    [(18, 3, 3), (24, 3, 4), (24, 2, 6), (10, 3, 2), (10, 2, 3), (14, 1, 0), (24, 1, 0)],
)
def test_each_goal_gets_at_least_half_of_an_equal_share(least: int, goals: int, each: int) -> None:
    assert fewest_each(least, goals) == each


@pytest.mark.parametrize("year", [1, 3])
@pytest.mark.parametrize("type_", ["sort", "match", "order", "spot", "quick"])
def test_there_is_room_for_it_in_every_game(type_: GameType, year: int) -> None:
    for goals in (2, 3):
        assert fewest_each(least_questions(type_, year), goals) * goals <= MOST_QUESTIONS / 2


async def test_the_writer_hears_how_many_each_goal_needs() -> None:
    ai = FakeAi(a_quick([*asked(TABLES, 10), *asked(ADDING, 9), *asked(HALVES, 9)]))
    result, steps = await make(ai, a_wish())
    assert steps == ["writing", "checking"]
    # Four, and some to spare
    assert ai.briefs[0]["at_least"] == {"A": 6, "B": 6, "C": 6}
    assert sum(shares(result).values()) == 24
    # Only the writer needs it.
    assert not any("at_least" in it for it in ai.checked)


async def test_when_we_pick_the_kind_it_hears_that_for_each_kind() -> None:
    ai = FakeAi(a_quick([*asked(TABLES, 10), *asked(ADDING, 9), *asked(HALVES, 9)]))
    await make(ai, a_wish(None))
    brief = ai.briefs[0]
    assert brief["at_least"].keys() == brief["questions"].keys()
    assert brief["at_least"]["quick"] == {"A": 6, "B": 6, "C": 6}
    for kind, each in brief["at_least"].items():
        assert sum(each.values()) <= brief["questions"][kind]


async def test_with_one_goal_nothing_changes() -> None:
    ai = FakeAi(a_quick(asked(TABLES, 15)), a_quick(asked(TABLES, 12, 15)))
    result, _ = await make(ai, a_wish(goals=(TABLES,)))
    assert shares(result) == {"A": 24}
    assert [it["questions"] for it in ai.briefs] == [29, 14]
    assert not any("at_least" in it for it in ai.briefs)


async def test_a_goal_that_is_missing_is_asked_for_though_there_are_enough_questions() -> None:
    """QA got three of these: three goals, and all questions for only one of them."""
    ai = FakeAi(a_quick(asked(TABLES, 28)), a_quick([*asked(ADDING, 7), *asked(HALVES, 7)]))
    result, steps = await make(ai, a_wish())
    assert steps == ["writing", "checking"] * 2
    second = ai.briefs[1]
    assert second["at_least"] == {"B": 7, "C": 7}
    assert second["questions"] == 14
    assert len(second["already_have"]) == 28
    # The good ones stay, and there are never more than a game can have.
    assert shares(result) == {"A": 10, "B": 7, "C": 7}


async def test_only_what_is_missing_is_asked_for() -> None:
    first = [*asked(TABLES, 20), *asked(ADDING, 5), *asked(HALVES, 3)]
    ai = FakeAi(a_quick(first), a_quick(asked(HALVES, 6, 3)))
    result, _ = await make(ai, a_wish())
    assert ai.briefs[1]["at_least"] == {"C": 6}
    assert ai.briefs[1]["questions"] == 6
    assert shares(result) == {"A": 10, "B": 5, "C": 9}


async def test_both_missing_questions_and_a_missing_goal() -> None:
    first = [*asked(TABLES, 8), *asked(ADDING, 7)]
    ai = FakeAi(a_quick(first), a_quick([*asked(HALVES, 9), *asked(TABLES, 5, 8)]))
    result, _ = await make(ai, a_wish())
    assert ai.briefs[1]["at_least"] == {"C": 9}
    assert ai.briefs[1]["questions"] == 24 - 15 + 5
    assert shares(result) == {"A": 8, "B": 7, "C": 9}


async def test_a_goal_that_does_not_work_in_this_kind_of_game() -> None:
    ai = FakeAi(*(a_quick(asked(TABLES, 14, n)) for n in (0, 14, 16)))
    result, steps = await make(ai, a_wish(goals=(TABLES, HALVES)))
    assert isinstance(result, Refused)
    assert steps.count("writing") == 3
    assert result.problem == (
        'We couldn\'t find enough good questions for "Find half of an amount" in this kind of '
        "game. Leave that goal out, or let us pick the kind of game."
    )
    assert result.used.tokens > 0


async def test_two_goals_that_do_not_work() -> None:
    ai = FakeAi(*(a_quick(asked(TABLES, 14, n)) for n in (0, 14, 16)))
    result, _ = await make(ai, a_wish())
    assert isinstance(result, Refused)
    assert '"Add numbers up to 100" and "Find half of an amount"' in result.problem
    assert "Leave those goals out" in result.problem


async def test_if_nothing_works_it_is_not_about_one_goal() -> None:
    few = [*asked(TABLES, 2), *asked(HALVES, 2)]
    result, _ = await make(FakeAi(*(a_quick(few) for _ in range(3))), a_wish())
    assert isinstance(result, Refused)
    assert "Pick another kind of game" in result.problem


async def test_if_we_picked_the_kind_another_one_comes_first() -> None:
    both = [asked(TABLES, 10), asked(HALVES, 10)]
    ai = FakeAi(a_quick(asked(TABLES, 26)), a_quick(asked(TABLES, 4, 26)), a_match(*both))
    result, _ = await make(ai, a_wish(None, (TABLES, HALVES)))
    # First the same kind again, because its questions are good.
    assert ai.briefs[1]["questions"] == ai.briefs[1]["at_least"]["C"] == 11
    third = ai.briefs[2]
    assert "quick" not in third["questions"]
    assert "already_have" not in third
    assert isinstance(result, Made)
    assert result.content.type == "match"
    assert shares(result) == {"A": 10, "C": 10}


async def test_if_no_kind_works_there_is_none_to_pick() -> None:
    ai = FakeAi(
        a_quick(asked(TABLES, 26)), a_quick(asked(TABLES, 4, 26)), a_match(asked(TABLES, 20))
    )
    result, _ = await make(ai, a_wish(None, (TABLES, HALVES)))
    assert isinstance(result, Refused)
    assert '"Find half of an amount"' in result.problem
    assert "kind of game" not in result.problem
    assert "Leave that goal out, or make another game for it." in result.problem


async def test_nests_without_a_place_for_a_goal_make_room_for_others() -> None:
    """In a later round the nests stay. So if a goal has nothing in them twice, they go."""

    def eggs(goal: Goal, numbers: range, border: int) -> list[dict[str, Any]]:
        nests = f"Less than {border}", f"{border} or more"
        return [
            {"text": str(n), "group": nests[n >= border], "why": "Look.", "goal": goal.code}
            for n in numbers
        ]

    def a_sort(border: int, *of: list[dict[str, Any]]) -> dict[str, Any]:
        found = [it for its in of for it in its]
        nests = [f"Less than {border}", f"{border} or more"]
        return {"type": "sort", "title": "T", "groups": nests, "questions": found}

    ai = FakeAi(
        a_sort(30, eggs(TABLES, range(20, 40), 30)),
        a_sort(30, eggs(TABLES, range(40, 44), 30)),
        a_sort(70, eggs(TABLES, range(60, 80), 70), eggs(HALVES, range(50, 58), 70)),
    )
    result, _ = await make(ai, a_wish("sort", (TABLES, HALVES)))
    assert ai.briefs[1]["groups"] == ["Less than 30", "30 or more"]
    assert "groups" not in ai.briefs[2]
    assert shares(result) == {"A": 16, "C": 8}


async def test_a_silent_ai_is_not_a_goal_that_does_not_work() -> None:
    ai = FakeAi(a_quick(asked(TABLES, 28)), NoAnswerError("late"), NoAnswerError("late"))
    assert isinstance((await make(ai, a_wish()))[0], Failed)


async def test_when_it_is_late_the_parent_hears_about_the_goal() -> None:
    ai = FakeAi(a_quick(asked(TABLES, 26)), a_quick(asked(TABLES, 4, 26)))
    steps: list[str] = []

    async def now(step: str) -> None:
        steps.append(step)

    maker = GameMaker(ai, rng=Random(5), clock=lambda: 31.0 * steps.count("checking"))  # noqa: S311
    result = await maker(a_wish(None, (TABLES, HALVES)), now)
    assert isinstance(result, Refused)
    assert "half of an amount" in result.problem


@pytest.mark.parametrize("type_", ["quick", None])
async def test_goals_that_the_parent_never_saw_are_no_promise(type_: GameType | None) -> None:
    """They only typed "times tables". The AI found three goals in it, and nobody told them."""
    ai = FakeAi(a_quick([*asked(TABLES, 25), *asked(HALVES, 2)]))
    result, steps = await make(ai, a_wish(type_, found_by_us=True))
    assert "at_least" in ai.briefs[0]
    assert steps == ["writing", "checking"]
    assert shares(result) == {"A": 22, "C": 2}


async def test_matching_keeps_the_share_of_each_goal_and_its_tables() -> None:
    # Each of these has the right side of another one, so they need tables of their own.
    twins = [it | {"ask": f"{it['right']} × 1"} for it in asked(TABLES, 6)]
    first = a_match(asked(TABLES, 20), twins, asked(ADDING, 3))
    ai = FakeAi(first, a_match(asked(ADDING, 4, 3), asked(HALVES, 8)))
    result, _ = await make(ai, a_wish("match"))
    found = shares(result)
    assert min(found[it.code] for it in ALL) >= 3
    assert isinstance(result, Made)
    assert isinstance(result.content, MatchContent)
    tables = Counter(it.table for it in result.content.pairs)
    assert min(tables.values()) >= 4
    assert sorted(tables) == [*range(1, len(tables) + 1)]


def test_the_goal_with_most_gives_first() -> None:
    said = a_quick([*asked(ADDING, 4), *asked(TABLES, 20), *asked(HALVES, 6)])
    draft = read_draft(said, "quick", ["A", "B", "C"], Random(5))  # noqa: S311
    assert draft
    left = at_most(draft.questions, 24)
    assert Counter(it.goal for it in left) == {"A": 14, "B": 4, "C": 6}
    # In the same order, and the last ones go.
    assert left == (*draft.questions[:18], *draft.questions[24:])
    assert at_most(draft.questions, 40) == draft.questions
    of_one = [it.model_copy(update={"goal": None}) for it in draft.questions]
    assert at_most(of_one, 24) == tuple(of_one[:24])
    assert missing(draft.questions, ["A", "B", "C"], 5) == {"B": 1}
    assert missing((), ["A", "B"], 0) == {}


def test_a_wish_is_a_promise_unless_we_say_so() -> None:
    assert a_wish().found_by_us is False
    assert replace(a_wish(), found_by_us=True).goals == ALL
