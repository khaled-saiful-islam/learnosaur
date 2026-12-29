"""Outside Maths two models answer blind, and both have to say what the writer said (GAME-4)."""

import asyncio
import json
from collections.abc import Callable, Sequence
from random import Random
from typing import Any, Literal

import pytest

from app.games.content import MatchContent, OrderItem, questions
from app.games.samples import Level
from app.making import levels
from app.making import make as making
from app.making.checkers import checkers_for, is_about_facts
from app.making.ilmu import Answer, NoAnswerError
from app.making.make import CHECKERS, WRITER, GameMaker
from app.making.parts import Failed, GameType, Goal, Made, Refused, Wish
from app.making.prompts import prompts_for
from app.values import Subject
from tests.making.blind import Key, answers, asked_in, choices_of, say

FIRST, SECOND = CHECKERS
PLURALS = Goal("3Xx.01", "Write more than one", "Words")
NOUNS = [
    "cat", "dog", "hen", "cow", "pig", "ant", "bee", "owl", "bat", "rat", "hat", "bag", "cup",
    "pen", "bed", "car", "bus", "van", "map", "net", "pan", "pot", "tap", "toy", "jar", "key",
]  # fmt: skip
QUESTIONS: list[dict[str, Any]] = [
    {
        "ask": f"What is more than one {it}?",
        "right": f"{it}s",
        "wrong": [f"{it}'s", f"{it}z"],
        "why": f"Add an s, as in {it}land.",
        "goal": PLURALS.code,
    }
    for it in NOUNS
]
KEY: Key = {it["ask"]: [it["right"]] for it in QUESTIONS}
QUICK = {"type": "quick", "title": "Run home", "questions": QUESTIONS}

# How many parts each of them gets for 25 questions, and how many the reader gets.
PARTS, READ_IN = 3, 2
SMALL_PARTS = 9
"""What those become the second time, if there was no answer"""

type Sent = dict[str, Any]
type Change = Callable[[Sent, dict[str, Any]], dict[str, Any]]


class TwoModels:
    """Both know what's right, unless one is told to do something else."""

    def __init__(self, key: Key = KEY, written: Sequence[Any] = (QUICK,) * 3) -> None:
        self.key = key
        self.written = list(written)
        self.changes: dict[str, Change] = {}
        """What a model makes of its right answers"""
        self.waits: dict[str, asyncio.Event | asyncio.Barrier] = {}
        self.stopped: list[str] = []
        """Those we don't wait for any more"""
        self.silent_reader: str | None = None
        self.finds: dict[str, str] = {}
        """What a model finds wrong with the reason of the first question it reads"""
        self.solving: list[tuple[str, Sent]] = []
        self.reading: list[str] = []
        self.systems: set[str] = set()
        self.briefs: list[Sent] = []

    async def __call__(
        self, model: str, system: str, user: str, *, most_tokens: int, patience: float
    ) -> Answer:
        sent = json.loads(user)
        self.systems.add(system)
        if model == WRITER:
            self.briefs.append(sent)
            return Answer(self.written.pop(0), 1_000)
        if "Nobody tells you" not in system:
            self.reading.append(model)
            if model == self.silent_reader:
                raise NoAnswerError("late", 10)
            said = {"steps": dict.fromkeys(sent["questions"], "Read."), "hurts": {}, "faults": {}}
            if model in self.finds:
                said["faults"] = {next(iter(sent["questions"])): self.finds[model]}
            return Answer(said, 10)
        self.solving.append((model, sent))
        if model in self.waits:
            try:
                await self.waits[model].wait()
            except asyncio.CancelledError:
                self.stopped.append(model)
                raise
        reply = answers(sent, self.key)
        if model in self.changes:
            reply = self.changes[model](sent, reply)
        return Answer(reply, 100 if model == FIRST else 1)

    def sent_to(self, model: str) -> list[Sent]:
        return [it for who, it in self.solving if who == model]


def nothing(*_: Any) -> dict[str, Any]:
    raise NoAnswerError("late", 7)


def says(asked: str, right: Sequence[str]) -> Change:
    """Another answer to this one question, and the right one to all others"""

    def change(sent: Sent, reply: dict[str, Any]) -> dict[str, Any]:
        of_it = [it for it in sent["questions"] if asked in asked_in(sent, it)]
        return reply | {it: say(sent, it, right) for it in of_it}

    return change


def skips(asked: str) -> Change:
    return lambda sent, reply: {it: reply[it] for it in reply if asked not in asked_in(sent, it)}


def without_a_list(asked: str) -> Change:
    def change(sent: Sent, reply: dict[str, Any]) -> dict[str, Any]:
        of_it = [it for it in reply if asked in asked_in(sent, it)]
        return reply | {it: {"right": reply[it]["right"][0]} for it in of_it}

    return change


async def make(
    ai: TwoModels,
    type_: GameType = "quick",
    subject: Subject = "english",
    seen: Any = None,
    level: Level = "medium",
) -> Made | Refused | Failed:
    async def now(_: Literal["writing", "checking"]) -> None: ...

    def watch(what: str, it: object) -> None:
        if seen is not None:
            seen.append((what, it))

    maker = GameMaker(ai, rng=Random(5), watch=watch)  # noqa: S311
    return await maker(Wish(3, subject, level, type_, (PLURALS,), "Animals"), now)


def dropped(seen: list[tuple[str, Any]]) -> list[tuple[str, Any]]:
    return [it for what, all_ in seen if what == "dropped" for it in all_]


@pytest.mark.parametrize("subject", ["english", "computing", "science", "humanities"])
async def test_both_answer_every_question(subject: Subject) -> None:
    ai = TwoModels()
    result = await make(ai, subject=subject)
    assert isinstance(result, Made)
    for model in CHECKERS:
        asked = [asked_in(sent, it) for sent in ai.sent_to(model) for it in sent["questions"]]
        assert sorted(asked) == sorted(KEY)
    # The words are read by one of them. About facts, both do.
    readers = [FIRST, SECOND] if is_about_facts(subject) else [FIRST]
    assert sorted(ai.reading) == sorted(readers * READ_IN)
    assert result.used.models == (WRITER, *CHECKERS)
    assert result.used.tokens == 1_000 + PARTS * 100 + PARTS * 1 + len(readers) * READ_IN * 10


async def test_each_subject_has_its_own_words_for_the_ai() -> None:
    ai = TwoModels()
    result = await make(ai)
    english = prompts_for("english")
    assert isinstance(result, Made)
    assert result.used.prompt_version == english.version
    write = "\n\n".join([english.write, english.kinds["quick"]])
    assert ai.systems == {write, english.solve, english.reasons}
    assert "number" not in ai.briefs[0]["level"]


@pytest.mark.parametrize("texts", [levels._LEVELS_ELSEWHERE, levels._LEVELS_OF_FACTS])
@pytest.mark.parametrize("level", ["easy", "medium", "advanced"])
def test_no_level_talks_of_numbers_outside_maths(texts: dict[str, str], level: str) -> None:
    text = texts[level]
    assert text.startswith(level.capitalize())
    assert not any(it in text for it in ("number", "%", "×", "times tables", "paper"))


@pytest.mark.parametrize("subject", ["science", "computing", "humanities"])
@pytest.mark.parametrize("level", ["easy", "medium", "advanced"])
async def test_a_level_means_more_than_rarer_examples_where_a_game_is_about_facts(
    subject: Subject, level: Level
) -> None:
    ai = TwoModels()
    await make(ai, subject=subject, level=level)
    assert ai.briefs[0]["level"] == levels._LEVELS_OF_FACTS[level]
    ai = TwoModels()
    await make(ai, level=level)
    assert ai.briefs[-1]["level"] == levels._LEVELS_ELSEWHERE[level]  # English


async def test_they_are_asked_at_the_same_time() -> None:
    ai = TwoModels()
    # All parts of both of them. One after the other would wait here for ever.
    ai.waits = dict.fromkeys(CHECKERS, asyncio.Barrier(2 * PARTS))
    async with asyncio.timeout(5):
        assert isinstance(await make(ai), Made)


async def test_each_has_a_mix_of_its_own() -> None:
    ai = TwoModels()
    await make(ai)
    seen = {}
    for model in CHECKERS:
        pages = [(sent, it) for sent in ai.sent_to(model) for it in sent["questions"]]
        seen[model] = {asked_in(*it): list(choices_of(*it).values()) for it in pages}
    assert list(seen[FIRST]) != list(seen[SECOND])
    assert sum(seen[FIRST][it] != seen[SECOND][it] for it in KEY) > len(KEY) / 3


@pytest.mark.parametrize("model", CHECKERS)
@pytest.mark.parametrize(
    "change",
    [
        pytest.param(says("one cat?", ["catz"]), id="another answer"),
        pytest.param(says("one cat?", ["cats", "catz"]), id="one more is right too"),
        pytest.param(says("one cat?", []), id="none is right"),
        pytest.param(skips("one cat?"), id="skipped"),
        pytest.param(without_a_list("one cat?"), id="a letter without its list"),
    ],
)  # fmt: skip
async def test_a_question_is_lost_if_one_of_them_does_not_agree(model: str, change: Change) -> None:
    ai, seen = TwoModels(), list[tuple[str, Any]]()
    ai.changes[model] = change
    result = await make(ai, seen=seen)
    assert isinstance(result, Made)
    lost = dropped(seen)
    assert len(lost) == 1
    assert all(why.startswith("not certain") for why, _ in lost)
    assert not {it.ask for _, it in lost} & {it.ask for it in questions(result.content)}  # type: ignore[union-attr]


@pytest.mark.parametrize("model", CHECKERS)
async def test_a_silent_one_is_asked_once_more_and_the_game_goes_on(model: str) -> None:
    """One late answer doesn't throw away what the writer and the others have done."""
    ai, seen = TwoModels(), list[tuple[str, Any]]()
    late = iter([True])

    def late_once(_: Sent, reply: dict[str, Any]) -> dict[str, Any]:
        if next(late, False):
            raise NoAnswerError("late", 7)
        return reply

    ai.changes[model] = late_once
    result = await make(ai, seen=seen)
    assert isinstance(result, Made)
    assert [what for what, _ in seen] == ["written", "dropped"]
    other = next(it for it in CHECKERS if it != model)
    assert len(ai.sent_to(model)) == len(ai.sent_to(other)) + SMALL_PARTS / PARTS


@pytest.mark.parametrize("model", CHECKERS)
async def test_one_hard_question_takes_only_two_others_with_it(model: str) -> None:
    """In our trial one never came back from the same nine questions, and the game was lost."""
    more = [QUESTIONS[0] | {"ask": f"What is more than one {it}?"} for it in ("sun", "log", "bin")]
    key = {it["ask"]: [it["right"]] for it in [*QUESTIONS, *more]}
    first_twelve = QUICK | {"questions": QUESTIONS[:12]}
    ai, seen = TwoModels(key, [first_twelve, QUICK | {"questions": more}]), list[tuple[str, Any]]()

    def stuck(sent: Sent, reply: dict[str, Any]) -> dict[str, Any]:
        if any("one cat?" in asked_in(sent, it) for it in sent["questions"]):
            raise NoAnswerError("late", 7)
        return reply

    ai.changes[model] = stuck
    result = await make(ai, seen=seen)
    print("SEEN", [(w, str(x)[:150]) for w, x in seen if w != "written"])
    assert isinstance(result, Made)
    assert "What is more than one cat?" not in {it.ask for it in questions(result.content)}  # type: ignore[union-attr]
    first = dropped(seen)[:3]
    assert "What is more than one cat?" in {it.ask for _, it in first}
    assert all("thought too long about this one" in why for why, _ in first)
    assert len(ai.briefs) == 2
    assert any("one cat?" in it and "thought too long" in it for it in ai.briefs[1]["mistakes"])


@pytest.mark.parametrize("model", CHECKERS)
async def test_nobody_steps_in_for_a_silent_one(model: str) -> None:
    ai, seen = TwoModels(), list[tuple[str, Any]]()
    ai.changes[model] = nothing
    result = await make(ai, seen=seen)
    assert isinstance(result, Failed)
    assert [it for what, it in seen if what == "no answer"] == ["The checker: late"] * 3
    assert not dropped(seen)
    # Nobody was asked in its place. In each of 3 rounds it was asked about each question twice.
    other = next(it for it in CHECKERS if it != model)
    assert len(ai.sent_to(other)) <= 3 * PARTS
    assert len(ai.sent_to(model)) == 3 * (PARTS + SMALL_PARTS)


@pytest.mark.parametrize(
    "broken",
    [
        pytest.param({}, id="nothing"),
        pytest.param({"answers": ["A", "B"]}, id="another shape"),
        pytest.param({str(n): "A" for n in range(1, 30)}, id="only letters"),
        pytest.param({str(n): {"right": "A"} for n in range(1, 30)}, id="no lists"),
    ],
)
@pytest.mark.parametrize("model", CHECKERS)
async def test_a_reply_in_a_broken_shape_is_no_answer(model: str, broken: Any) -> None:
    """Not that all the questions are wrong: then the writer would hear so."""
    ai, seen = TwoModels(), list[tuple[str, Any]]()
    ai.changes[model] = lambda *_: broken if len(ai.briefs) == 1 else answers(_[0], KEY)
    assert isinstance(await make(ai, seen=seen), Made)
    assert [what for what, _ in seen] == ["written", "no answer", "written", "dropped"]
    assert "mistakes" not in ai.briefs[1]


async def test_what_both_cost_is_counted_also_if_one_is_silent() -> None:
    ai = TwoModels()
    ai.changes[SECOND] = nothing
    result = await make(ai)
    assert isinstance(result, Failed)
    # In each round: the writer, the words, all parts of the first, and 7 for each silence.
    a_round = 1_000 + READ_IN * 10 + PARTS * 100 + (PARTS + SMALL_PARTS) * 7
    assert result.used.tokens == 3 * a_round


async def test_if_one_is_silent_nobody_waits_for_the_other() -> None:
    """115 seconds have to be enough for all three rounds."""
    ai = TwoModels()
    ai.waits[FIRST] = never = asyncio.Event()

    def silent_once(sent: Sent, reply: dict[str, Any]) -> dict[str, Any]:
        if len(ai.briefs) == 1:
            raise NoAnswerError("late", 7)
        never.set()
        return reply

    ai.changes[SECOND] = silent_once
    async with asyncio.timeout(5):
        assert isinstance(await make(ai), Made)
    assert ai.stopped == [FIRST] * PARTS


async def test_a_slow_one_ends_with_the_whole_build(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(making, "_WHOLE_BUILD_SECONDS", 0.2)
    ai = TwoModels()
    ai.waits[SECOND] = asyncio.Event()
    async with asyncio.timeout(5):
        result = await make(ai)
    assert isinstance(result, Failed)
    # Nobody tells us what the last ones cost, so we count what such an answer usually costs.
    known = 1_000 + PARTS * 100 + READ_IN * 10
    assert known + PARTS * 1_500 < result.used.tokens < known + PARTS * 4_000


async def test_for_the_words_the_other_one_steps_in() -> None:
    ai = TwoModels()
    ai.silent_reader = FIRST
    assert isinstance(await make(ai), Made)
    assert sorted(ai.reading) == sorted([*CHECKERS] * 2)


@pytest.mark.parametrize("model", CHECKERS)
async def test_about_facts_one_who_sees_a_half_truth_is_enough(model: str) -> None:
    """ "The anthers make dust" got past the first one, and the second one saw it."""
    ai = TwoModels()
    seen: list[tuple[str, Any]] = []
    ai.finds[model] = "untrue: they make pollen"
    await make(ai, subject="science", seen=seen)
    assert [why for why, _ in dropped(seen)][:READ_IN] == ["untrue: they make pollen"] * READ_IN


async def test_the_second_reader_may_be_silent_but_not_both() -> None:
    ai = TwoModels()
    ai.silent_reader = SECOND
    assert isinstance(await make(ai, subject="science"), Made)
    ai = TwoModels()
    ai.silent_reader = FIRST
    assert isinstance(await make(ai, subject="science"), Made)
    assert ai.reading.count(SECOND) >= READ_IN


async def test_an_error_nobody_expected_stays_what_it_is() -> None:
    ai = TwoModels()

    def breaks(*_: Any) -> dict[str, Any]:
        raise RuntimeError("a mistake of ours")

    ai.changes[FIRST] = breaks
    with pytest.raises(RuntimeError, match="a mistake of ours"):
        await make(ai)


async def test_each_answer_is_paid_for_and_each_silence_too() -> None:
    async def ask(
        model: str, system: str, user: str, *, most_tokens: int, patience: float
    ) -> Answer:
        if model == SECOND:
            raise NoAnswerError("late", 7)
        return Answer({}, 100)

    spent: list[int] = []
    by = checkers_for("english", ask, CHECKERS, most_tokens=1, patience=1, pay=spent.append)
    await by.solve[0]("", {})
    with pytest.raises(NoAnswerError):
        await by.solve[1]("", {})
    assert spent == [100, 7]


@pytest.mark.parametrize("models", [(FIRST,), (FIRST, FIRST), ()])
def test_one_model_is_never_enough(models: tuple[str, ...]) -> None:
    with pytest.raises(ValueError, match="Two different models have to agree on english"):
        checkers_for("english", TwoModels(), models, most_tokens=1, patience=1)


OPPOSITES = {
    "hot": "cold", "big": "small", "old": "new", "wet": "dry", "up": "down", "in": "out",
    "day": "night", "good": "bad", "happy": "sad", "fast": "slow", "long": "short", "hard": "soft",
    "full": "empty", "open": "shut", "loud": "quiet", "light": "dark", "thick": "thin",
    "near": "far", "early": "late", "clean": "dirty", "rich": "poor",
}  # fmt: skip


def matching(title: str, pairs: Sequence[tuple[str, str]]) -> dict[str, Any]:
    each = [
        {"left": a, "right": b, "why": f"As in {''.join(a.split())}land.", "goal": PLURALS.code}
        for a, b in pairs
    ]
    return {"type": "match", "title": title, "questions": each}


def tables(result: object) -> dict[str, int]:
    assert isinstance(result, Made)
    assert isinstance(result.content, MatchContent)
    return {it.left: it.table for it in result.content.pairs}


@pytest.mark.parametrize("model", CHECKERS)
async def test_two_that_one_of_them_mixes_up_never_share_a_table(model: str) -> None:
    written = matching("Opposites", list(OPPOSITES.items()))
    key = {it: [right] for it, right in OPPOSITES.items()}
    ai = TwoModels(key, [written])
    agreed = tables(await make(ai, "match"))
    one, other, *_ = [it for it, table in agreed.items() if table == 1]
    # The rights have other letters for each of them.
    assert ai.sent_to(FIRST)[0]["choices"] != ai.sent_to(SECOND)[0]["choices"]

    ai = TwoModels(key, [written])
    # Say it's "old", and it goes with "small" too, one of them says. That's a fault on one table.
    ai.changes[model] = says(f'"{one}"', [OPPOSITES[one], OPPOSITES[other]])
    apart = tables(await make(ai, "match"))
    assert apart.get(one) != apart.get(other)


async def test_in_matching_each_is_asked_about_a_few_pairs_at_a_time() -> None:
    """With all right sides of a game to choose from, one of them thought until it was too late."""
    things = [f"a {it}" for it in NOUNS[:14]]
    made_of = ["wood", "glass", "paper", "stone", "wool", "metal", "rubber"]
    pairs = [(it, made_of[n % 7]) for n, it in enumerate(things)]
    ai = TwoModels({a: [b] for a, b in pairs}, [matching("What it's made of", pairs)])
    laid = tables(await make(ai, "match", "science"))

    def asked(model: str) -> list[tuple[set[str], list[str]]]:
        sent = ai.sent_to(model)
        return [
            ({asked_in(it, n) for n in it["questions"]}, list(it["choices"].values()))
            for it in sent
        ]

    first, second = asked(FIRST), asked(SECOND)
    assert [len(questions) for questions, _ in first] == [7, 7]
    # Both see the same few, each in a mix of its own, and nothing that isn't one of them.
    assert [it for it, _ in first] == [it for it, _ in second]
    assert all(sorted(choices) == sorted(made_of) for _, choices in first + second)
    # Each thing they're made of is there twice, and never on the same table.
    assert len(laid) >= 10
    for table in set(laid.values()):
        rights = [right for left, right in pairs if laid.get(left) == table]
        assert len(rights) == len(set(rights)) >= 4


async def test_if_one_never_answers_about_a_few_pairs_the_others_still_make_a_game() -> None:
    ai = TwoModels({it: [right] for it, right in OPPOSITES.items()}, [])
    ai.written = [matching("Opposites", list(OPPOSITES.items()))] * 3

    def stuck(sent: Sent, reply: dict[str, Any]) -> dict[str, Any]:
        return nothing() if "cold" in sent["choices"].values() else reply

    ai.changes[FIRST] = stuck
    laid = tables(await make(ai, "match"))
    assert "hot" not in laid
    assert len(laid) >= 10


async def test_code_puts_the_alphabet_right_and_both_still_look() -> None:
    words = [NOUNS[n : n + 3] for n in range(0, 24)]
    asked = [
        {
            "ask": "Put these words in alphabetical order",
            "cards": sorted(it, reverse=True),
            "why": "Say the alphabet.",
            "goal": PLURALS.code,
        }
        for it in words
        if len(it) == 3
    ]
    ai = TwoModels({}, [{"type": "order", "title": "ABC", "questions": asked}] * 3)

    def in_order(sent: Sent, _: dict[str, Any]) -> dict[str, Any]:
        return {
            it: say(sent, it, sorted(choices_of(sent, it).values())) for it in sent["questions"]
        }

    ai.key = {" ".join([str(asked[0]["ask"]), *sorted(it)]): sorted(it) for it in words}
    ai.changes = dict.fromkeys(CHECKERS, in_order)
    result = await make(ai, "order")
    assert isinstance(result, Made)
    for it in questions(result.content):
        assert isinstance(it, OrderItem)
        assert list(it.cards) == sorted(it.cards)
    assert {who for who, _ in ai.solving} == {*CHECKERS}
