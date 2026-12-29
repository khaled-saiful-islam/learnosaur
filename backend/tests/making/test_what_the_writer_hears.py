"""The writer hears why a question couldn't be used, so the next round goes better (GAME-4)."""

from random import Random
from typing import Any

import pytest

from app.games.content import MOST_QUESTIONS, Pair, QuickItem, SpotItem
from app.making.answers import Fits
from app.making.drafts import read_draft, without_doubles
from app.making.ilmu import NoAnswerError
from app.making.make import CHECKERS, _Work
from app.making.parts import Goal, Made, Used, Wish
from app.making.tables import in_the_way
from app.values import Subject
from tests.making.right_elsewhere import match, order
from tests.making.test_two_checkers import KEY, QUESTIONS, TwoModels, make, says

FIRST, SECOND = CHECKERS


def with_questions(*asked: dict[str, Any]) -> dict[str, Any]:
    return {"type": "quick", "title": "Run home", "questions": list(asked)}


def with_a_double(question: dict[str, Any]) -> dict[str, Any]:
    return question | {"wrong": [question["right"], "none"]}


async def heard(ai: TwoModels, **more: Any) -> list[str]:
    assert isinstance(await make(ai, **more), Made)
    return list(ai.briefs[1]["mistakes"])


@pytest.mark.parametrize("subject", ["english", "maths"])
async def test_what_somebody_else_found_right(subject: Subject) -> None:
    ai = TwoModels(written=[with_questions(*QUESTIONS[:12]), with_questions(*QUESTIONS[12:])])
    ai.changes[FIRST] = says("one cat?", ["catz", "cats"])
    (said,) = await heard(ai, subject=subject)
    assert "What is more than one cat?" in said
    assert "without knowing your answer, somebody found these right: " in said
    assert {it in said.split("found these right: ")[1] for it in ("cats", "catz")} == {True}


async def test_nothing_right_is_worth_saying_too() -> None:
    ai = TwoModels(written=[with_questions(*QUESTIONS[:12]), with_questions(*QUESTIONS[12:])])
    ai.changes[SECOND] = says("one cat?", [])
    (said,) = await heard(ai)
    assert said.endswith("without knowing your answer, somebody found none of them right")


@pytest.mark.parametrize("sign", ["\u00ad", "\u2060", "\ufeff"])
@pytest.mark.parametrize("where", ["ask", "right", "why"])
def test_a_sign_nobody_sees_is_taken_out(sign: str, where: str) -> None:
    """Models put one in now and then, to show where a word can be split."""
    odd = QUESTIONS[0] | {where: sign.join(QUESTIONS[0][where])}
    draft, plain = (
        read_draft(with_questions(it), "quick", [odd["goal"]], Random(1), "english")  # noqa: S311
        for it in (odd, QUESTIONS[0])
    )
    assert draft
    assert draft.questions
    assert draft == plain


@pytest.mark.parametrize(
    "odd",
    [
        {"ask": "What is\u202e more than one cat?"},
        {"ask": "What is more\u200bthan one cat?"},
        {"why": "Add\u3164 an s."},
        {"right": "\u2764", "wrong": ["\u2764\ufe0f", "no"]},
        {"ask": "What is more than one cat \ud83e?"},
    ],
)
def test_one_question_with_something_hidden_does_not_lose_the_game(odd: dict[str, Any]) -> None:
    """Our last check refuses a whole game for it. That's too late to leave out one question."""
    said = with_questions(QUESTIONS[0] | odd, QUESTIONS[1])
    draft = read_draft(said, "quick", [QUESTIONS[0]["goal"]], Random(1), "english")  # noqa: S311
    assert draft
    assert [it.ask for it in draft.questions if isinstance(it, QuickItem)] == [QUESTIONS[1]["ask"]]
    ((shown, _),) = draft.unread
    assert shown.encode(), "ILMU can't be sent half an emoji"


async def test_a_question_we_could_not_read() -> None:
    """In our trial 16 of 17 were thrown away in silence, and the next round was no better."""
    long, double = QUESTIONS[0], QUESTIONS[1]
    broken = [
        long | {"ask": "What is more than one cat? " * 5},
        double | {"wrong": [double["right"], "dogz"]},
        {"ask": "What?", "why": "So.", "goal": long["goal"]},
        "not a question",
    ]
    ai = TwoModels(
        written=[{**with_questions(*QUESTIONS[2:14]), "questions": [*broken, *QUESTIONS[2:14]]},
                 with_questions(*QUESTIONS[14:])]
    )  # fmt: skip
    long_said, double_said, missing, shape = await heard(ai)
    assert "What is more than one cat?" in long_said
    assert "at most" in long_said
    assert "letters long" in long_said
    assert "String" not in long_said
    assert "Two answers are the same" in double_said
    assert "a field is missing" in missing
    assert shape == "not a question: it isn't an object"


async def test_one_of_each_kind_comes_first() -> None:
    """There's room for ten. Ten times the same would hide the others."""
    written = [with_a_double(it) for it in QUESTIONS[:13]]
    ai = TwoModels(written=[with_questions(*written, *QUESTIONS[13:]), with_questions(*QUESTIONS)])
    ai.changes[FIRST] = says("one key?", ["keyz"])
    mistakes = await heard(ai)
    assert len(mistakes) == 10
    assert sum("somebody found" in it for it in mistakes) == 1


async def test_it_is_heard_too_if_a_checker_was_silent() -> None:
    broken = with_a_double(QUESTIONS[0])
    ai = TwoModels(written=[with_questions(broken, *QUESTIONS[1:]), with_questions(*QUESTIONS)])

    def silent_at_first(_: Any, reply: Any) -> Any:
        if len(ai.briefs) == 1:
            raise NoAnswerError("late", 7)
        return reply

    ai.changes[FIRST] = silent_at_first
    (said,) = await heard(ai)
    assert "one cat?" in said


def test_a_goal_that_nobody_picked() -> None:
    asked = [QUESTIONS[0] | {"goal": it} for it in ("3Aa.01", "9Zz.99")]
    draft = read_draft(with_questions(*asked), "quick", ["3Aa.01", "3Bb.01"], Random(5))  # noqa: S311
    assert draft
    assert len(draft.questions) == 1
    assert [why for _, why in draft.unread] == ["its `goal` isn't one of the `goals`"]


def test_the_slip_put_right_beside_it_is_left_out() -> None:
    """It gives the slip away, and in our trial the writer did it every time."""
    slip = {
        "ask": "Which one is wrong?",
        "true": ["Fewer people came.", "Less rain fell."],
        "slip": "Less people came.",
        "fix": "Fewer people came.",
        "why": "You can count people.",
        "goal": "6Wg.06",
    }
    said = {"type": "spot", "title": "Slips", "questions": [slip]}
    for seed in range(9):
        draft = read_draft(said, "spot", ["6Wg.06"], Random(seed), "english")  # noqa: S311
        assert draft
        (it,) = draft.questions
        assert isinstance(it, SpotItem)
        assert set(it.lines) == {"Less people came.", "Less rain fell."}
        assert it.lines[it.wrong] == "Less people came."


def test_a_fix_among_the_lines_is_told() -> None:
    slip = {
        "ask": "Which one is wrong?",
        "true": ["The men's shoes were muddy."],
        "slip": "The mens' shoes were muddy.",
        "fix": "The men's shoes were muddy.",
        "why": "There are several men.",
        "goal": "4Wg.03",
    }
    said = {"type": "spot", "title": "Slips", "questions": [slip]}
    draft = read_draft(said, "spot", ["4Wg.03"], Random(5), "english")  # noqa: S311
    assert draft
    assert not draft.questions
    ((what, why),) = draft.unread
    assert what.startswith("Which one is wrong?")
    assert "already one of the lines" in why


@pytest.mark.parametrize("others", [["It has two feet.", "It runs."], ["It runs."]])
def test_a_slip_that_nothing_is_wrong_with(others: list[str]) -> None:
    """A real one. It broke the whole game: the others of a game don't suffer for one of them."""
    good = {
        "ask": "Which one is wrong?",
        "true": ["It has two feet.", "It runs."],
        "slip": "It has two foots.",
        "fix": "It has two feet!",
        "why": "One foot, two feet.",
        "goal": "3Ww.05",
    }
    same = "The dinosaur has a big foot."
    said = {
        "type": "spot",
        "title": "Slips",
        "questions": [good | {"slip": same, "fix": same, "true": others}, good],
    }
    for seed in range(5):
        draft = read_draft(said, "spot", ["3Ww.05"], Random(seed), "english")  # noqa: S311
        assert draft
        assert [it.why for it in draft.questions] == [good["why"]]
        ((_, why),) = draft.unread
        assert "the same" in why


@pytest.mark.parametrize("subject", ["english", "maths"])
def test_a_pair_the_other_way_round_is_the_same_pair(subject: Subject) -> None:
    pairs = match(subject, "Rhymes", {"see": "bee", "bee": "see", "sun": "run"}).questions
    assert without_doubles(pairs) == (pairs[0], pairs[2])


def test_the_same_cards_in_the_same_order() -> None:
    cards = ["A", "B", "C"]
    asked = order(
        "english",
        ("Put these letters in order", cards),
        ("Put these letters in ABC order", cards),
        ("Start with C", cards[::-1]),
        ("Start with C", ["C", "A", "B"]),
    ).questions
    # The last has the question and the cards of the third.
    assert without_doubles(asked) == (asked[0], asked[2])


def test_a_word_is_never_on_both_sides_of_a_table() -> None:
    one, other = (
        Pair(id="new", left=left, right=right, why="They rhyme.")
        for left, right in (("see", "tree"), ("bee", "see"))
    )
    nothing_else_fits: Fits = {(one.left, other.right): False, (other.left, one.right): False}
    assert in_the_way(one, other, nothing_else_fits)
    assert in_the_way(other, one, nothing_else_fits)


def test_with_more_goals_the_kind_has_room_for_each() -> None:
    def choose(*goals: Goal) -> str:
        work = _Work(Wish(3, "english", "medium", None, goals, ""), Used((), ""))
        return str(work.brief(work.kinds)["choose"])

    one, two = Goal("3Aa.01", "One thing", "A"), Goal("3Bb.01", "Another", "B")
    assert "every one of the goals" in choose(one, two)
    assert "every one" not in choose(one)


def test_there_is_room_for_the_questions_of_these_tests() -> None:
    assert len(KEY) >= MOST_QUESTIONS
