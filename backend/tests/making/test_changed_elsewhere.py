"""Checking a question that a parent changed in a game that isn't about Maths (GAME-4, GAME-8)."""

import json
from collections.abc import Callable
from typing import Any

import pytest

from app.games.content import GameContent, check_changed
from app.making.changed import ChangeChecker
from app.making.checkers import CHECKERS
from app.making.ilmu import Answer, NoAnswerError
from app.making.parts import Changed
from app.making.prompts import prompts_for
from app.values import Subject
from tests.making.blind import Key, answers, asked_in, say

WORDS = [f"word{chr(97 + n)}" for n in range(20)]

type Sent = dict[str, Any]
type Reply = Callable[[Sent], dict[str, Any] | None]


def quick(**changes: Any) -> tuple[GameContent, Key]:
    asked = [
        {"id": f"i{n}", "ask": f"Which is {it}?", "choices": [it, "none"], "answer": 0, "why": "So"}
        for n, it in enumerate(WORDS)
    ]
    asked[7] |= changes
    key = {str(it["ask"]): [it["choices"][it["answer"]]] for it in asked}  # type: ignore[index]
    return check_changed({"type": "quick", "items": asked}), key


def order(ask: str, *cards: str) -> tuple[GameContent, Key]:
    asked = [
        {"id": f"i{n}", "ask": "What's first?", "cards": [it, "b", "c"], "why": "So."}
        for n, it in enumerate(WORDS)
    ]
    asked[7] |= {"ask": ask, "cards": cards}
    return check_changed({"type": "order", "items": asked}), {
        " ".join([ask, *sorted(cards)]): cards
    }


def match(left: str, right: str) -> tuple[GameContent, Key]:
    pairs = [
        {"id": f"i{n}", "left": it, "right": it[-1], "why": "So.", "table": n // 4 + 1}
        for n, it in enumerate(WORDS)
    ]
    pairs[7] |= {"left": left, "right": right}
    key = {str(it["left"]): [str(it["right"])] for it in pairs}
    return check_changed({"type": "match", "pairs": pairs}), key


async def check(
    changed: tuple[GameContent, Key],
    subject: Subject = "english",
    read: Any = None,
    instead: dict[str, Reply] | None = None,
) -> tuple[str | None, list[tuple[str, Sent]]]:
    """`instead` is what a model answers, if it's not what's right."""
    content, key = changed
    solving: list[tuple[str, Sent]] = []

    async def ask(
        model: str, system: str, user: str, *, most_tokens: int, patience: float
    ) -> Answer:
        sent = json.loads(user)
        if system == prompts_for(subject).reasons:
            return Answer(read or {"steps": {"1": "Fine."}, "hurts": {}, "faults": {}}, 10)
        assert system == prompts_for(subject).solve
        solving.append((model, sent))
        reply = (instead or {}).get(model, lambda it: answers(it, key))
        said = reply(sent)
        if said is None:
            raise NoAnswerError("late")
        return Answer(said, 10)

    problem = await ChangeChecker(ask)(Changed(3, subject, "Dino eggs", content, "i7"))
    return problem, solving


async def test_both_answer_it_and_only_it() -> None:
    problem, solving = await check(
        quick(ask="More than one foot?", choices=["foots", "feet"], answer=1)
    )
    assert problem is None
    assert sorted(who for who, _ in solving) == sorted(CHECKERS)
    assert all(len(sent["questions"]) == 1 for _, sent in solving)


@pytest.mark.parametrize("who", CHECKERS)
async def test_it_is_not_saved_if_one_of_them_does_not_agree(who: str) -> None:
    problem, _ = await check(quick(), instead={who: lambda it: {"1": say(it, "1", ["none"])}})
    assert problem == "We came to another answer. Please check this question again."


@pytest.mark.parametrize("who", CHECKERS)
@pytest.mark.parametrize("said", [None, {}, {"1": "A"}])
async def test_if_one_gives_no_answer_we_cannot_tell(who: str, said: Any) -> None:
    with pytest.raises(NoAnswerError):
        await check(quick(), instead={who: lambda _: said})


async def test_what_code_finds_right_is_asked_too() -> None:
    changed = quick(ask="How many mm are in 2 cm?", choices=["20", "200"])
    problem, solving = await check(changed, "science")
    assert problem is None
    assert len(solving) == 2


async def test_a_clear_mistake_is_said_without_asking() -> None:
    changed = quick(ask="How many mm are in 2 cm?", choices=["200", "20"])
    problem, solving = await check(changed, "science")
    assert problem == "The right answer is 20."
    assert not solving


async def test_words_that_are_not_in_the_order_of_the_alphabet() -> None:
    abc = "Put these words in alphabetical order"
    problem, solving = await check(order(abc, "cat", "bee", "ant"))
    assert problem
    assert "order of the alphabet" in problem
    assert not solving
    problem, solving = await check(order(abc, "ant", "bee", "cat"))
    assert problem is None
    assert len(solving) == 2


async def test_a_sentence_in_order_is_not_a_question_of_size() -> None:
    problem, _ = await check(order("Make a sentence", "Two", "cats", "ran"))
    assert problem is None


async def test_all_pairs_of_its_table_are_asked() -> None:
    problem, solving = await check(match("two", "too"))
    assert problem is None
    for _, sent in solving:
        asked = {asked_in(sent, it) for it in sent["questions"]}
        assert asked == {f'What goes with "{it}"?' for it in (*WORDS[4:7], "two")}


@pytest.mark.parametrize("who", CHECKERS)
async def test_a_pair_that_one_of_them_mixes_up_with_another(who: str) -> None:
    changed = match("two", "too")

    def also_fits(sent: Sent) -> dict[str, Any]:
        number = next(it for it in sent["questions"] if WORDS[4] in asked_in(sent, it))
        return answers(sent, changed[1]) | {number: say(sent, number, ["e", "too"])}

    problem, _ = await check(changed, instead={who: also_fits})
    assert problem == "One of these two fits another pair too."


async def test_a_pair_of_small_and_big_letters() -> None:
    assert (await check(match("cat", "CAT")))[0] is None
    problem, _ = await check(match("cat", "cat"))
    assert problem == "These two are the same, so there's nothing to work out."


async def test_a_fault_in_the_words() -> None:
    problem, _ = await check(
        quick(), read={"steps": {"1": "?"}, "hurts": {}, "faults": {"1": "untrue: so"}}
    )
    assert problem == "Something in this question or its reason isn't true."


async def test_what_could_hurt_is_told_as_that() -> None:
    read = {"steps": {"1": "?"}, "hurts": {"1": "touches a hot kettle"}, "faults": {}}
    problem, _ = await check(quick(), "science", read=read)
    assert problem == "A child who tries this at home could get hurt."
