"""Checks every question before a parent sees the game (GAME-4).

First code works out what it can. What it can't, another model answers without being told the
answer. Then that model reads all the words. A question that fails anywhere is dropped.
"""

import asyncio
import re
from collections import ChainMap
from collections.abc import Collection, Sequence
from dataclasses import dataclass, field
from itertools import batched
from math import ceil
from random import Random
from string import ascii_uppercase
from typing import Any

from app.games.content import OrderItem, Pair, Question, QuickItem, SortItem, SpotItem
from app.making import answers
from app.making.answers import Fits
from app.making.drafts import Draft
from app.making.given_away import WHY, given_away, nests_are_goals
from app.making.heard import instead_of_the_answer
from app.making.ilmu import Answer, NoAnswerError
from app.making.pairs import Unclear, has_open_gap, unclear
from app.making.parts import GameType
from app.making.prompts import REASONS, SOLVE, Asker
from app.making.tables import lay

_MOST_AT_ONCE = 13
NOT_CHECKED = "it wasn't checked"
_NUMBER = re.compile(r"\d+")
# "Make the bottom numbers the same" is fine. "All the bottom numbers are 4" has to be true.
_SAME_BOTTOM = re.compile(
    r"\bbottom numbers? (?:is|are) (?:all )?(?:the same|\d+)\b", re.IGNORECASE
)
_BOTTOM = re.compile(r"\d/(\d+)")
# A game can have more than 26 pairs at first.
_LETTERS = [*ascii_uppercase, *(f"A{it}" for it in ascii_uppercase)]

# The writer hears this too, so it can do better the next time.
_WRONG: dict[GameType, str] = {
    "sort": "it's in the wrong nest, or it fits more than one. If it fits more, the names of the "
    "nests don't leave each other out",
    "match": "the two don't belong together",
    "order": "two cards are worth the same, or the order isn't right. Days and months have no "
    'size, so ask "Start with Friday"',
    "spot": "the slip is true, another line is false too, or the fix is wrong",
    "quick": "the right answer isn't right, or another one is right too",
}


_GUESSING = (
    "too many questions with only two answers: a child who guesses gets half of them right. Ask "
    "for the answer itself, with two wrong ones"
)
_ONLY_GOALS = (
    "each nest is one of the goals, so nobody practises them. Take one of the goals, or names that "
    "each have eggs of every goal"
)
_UNCLEAR: dict[Unclear, str] = {
    "gap": "nothing says what the gap should make: write the whole sum, such as 6 + ? = 10",
    "same": "the two sides are the same, so there's nothing to work out",
    "title": "nothing says why these two numbers belong together: the title has to, such as "
    '"Pairs that make 10"',
}


@dataclass(frozen=True)
class Checked:
    draft: Draft
    tokens: int
    is_title_fine: bool = False
    """Only if somebody has read it"""
    dropped: tuple[tuple[str, Question], ...] = ()
    """Why, and what"""


async def check(draft: Draft, about: dict[str, Any], ask: Asker, rng: Random) -> Checked:
    """Raises NoAnswerError if the other model doesn't answer: then nothing is proven."""
    draft = draft.only(_put_right(it) for it in draft.questions)
    if nests_are_goals(draft):
        return Checked(
            draft.only(()), 0, dropped=tuple((_ONLY_GOALS, it) for it in draft.questions)
        )
    if shown := given_away(draft):
        # The idea itself was wrong, so there's nothing to ask the other model.
        return Checked(draft.only(()), 0, dropped=tuple((WHY[draft.type], it) for it in shown))
    dropped = [(why, it) for it in draft.questions if (why := _at_first_sight(it, draft))]
    dropped += [(_GUESSING, it) for it in _too_many_guesses(draft)]
    first = [it for _, it in dropped]
    code = by_code(draft.only(it for it in draft.questions if it not in first))
    dropped += [(_WRONG[draft.type], it) for it in code.wrong]
    left = draft.only(it for it in draft.questions if it in code.right or it in code.unsure)
    if not left.questions:
        return Checked(left, 0, dropped=tuple(dropped))
    solved, (faults, tokens) = await asyncio.gather(
        solve(left, code.unsure, ask, rng), _read(left, about | {"title": left.title}, ask)
    )
    kept: list[Question] = []
    for number, it in enumerate(left.questions, 1):
        if it in solved.differ:
            dropped.append((f"not certain: {_WRONG[draft.type]}", it))
        elif fault := faults.get(str(number)):
            dropped.append((fault, it))
        elif "title" in faults and isinstance(it, Pair) and unclear(it, left.with_title("")):
            # Without this title, nothing says how they belong together.
            dropped.append((_UNCLEAR["title"], it))
        else:
            kept.append(it)
    if draft.type == "match":
        pairs = [it for it in kept if isinstance(it, Pair)]
        laid, too_many = lay(pairs, solved.fits | code.certain)
        kept = [*laid]
        dropped += [("too many pairs have the same answer", it) for it in too_many]
    is_title_fine = "title" not in faults
    return Checked(left.only(kept), solved.tokens + tokens, is_title_fine, tuple(dropped))


async def _read(draft: Draft, about: dict[str, Any], ask: Asker) -> tuple[dict[str, str], int]:
    """What's wrong with the words, by the number of the question"""
    parts = [dict(it) for it in _in_parts(with_reasons(draft).items())]
    reads = await asyncio.gather(*(ask(REASONS, about | {"questions": it}) for it in parts))
    faults = [faults_in(read, part) for part, read in zip(parts, reads, strict=True)]
    return dict(ChainMap(*faults)), sum(it.tokens for it in reads)


def _in_parts[T](things: Collection[T]) -> list[tuple[T, ...]]:
    """All about as long. The parts are asked at the same time, so it goes faster."""
    if not things:
        return []
    count = ceil(len(things) / _MOST_AT_ONCE)
    return list(batched(things, ceil(len(things) / count), strict=False))


def _at_first_sight(question: Question, draft: Draft) -> str | None:
    if has_false_reason(question):
        return "a sum in `why` isn't true"
    if why := cannot_be_known(question, draft):
        return _UNCLEAR[why]
    if isinstance(question, SortItem):
        name = next(it.label for it in draft.groups if it.id == question.group)
        words = rf"(?<!\w){re.escape(name)}(?!\w)"
        if re.search("[^\\W\\d]", name) and re.search(words, question.text, re.IGNORECASE):
            return "the text has the name of its nest in it, so it gives the answer away"
    if isinstance(question, OrderItem) and _SAME_BOTTOM.search(question.why):
        bottoms = {below for card in question.cards for below in _BOTTOM.findall(card)}
        if len(bottoms) > 1:
            return "the bottom numbers aren't the same: write first what each fraction is worth"
    return None


def _too_many_guesses(draft: Draft) -> tuple[Question, ...]:
    """Yes-or-no questions, for example. One in four is enough."""
    guesses = [it for it in draft.questions if isinstance(it, QuickItem) and len(it.choices) == 2]
    return tuple(guesses[len(draft.questions) // 4 :])


def cannot_be_known(question: Question, draft: Draft) -> Unclear | None:
    """Whether something is missing that no child could know."""
    if isinstance(question, Pair):
        return unclear(question, draft)
    text = question.text if isinstance(question, SortItem) else question.ask
    return "gap" if has_open_gap(text) else None


def _put_right(question: Question) -> Question:
    """Cards in a wrong order can stay, if code knows the right one.

    And a question that would say its own answer is read aloud in another way.
    """
    if isinstance(question, OrderItem):
        cards = answers.put_in_order(question.ask, question.cards)
        return question.model_copy(update={"cards": tuple(cards)}) if cards else question
    if isinstance(question, QuickItem):
        say = instead_of_the_answer(question.ask, question.choices[question.answer])
        return question.model_copy(update={"say": say}) if say else question
    return question


@dataclass(frozen=True)
class Solved:
    differ: tuple[Question, ...] = ()
    """The other model answers these differently, or not at all."""
    fits: Fits = field(default_factory=dict)
    """In matching: what it found for each left side it was asked about"""
    tokens: int = 0


@dataclass(frozen=True)
class ByCode:
    right: tuple[Question, ...]
    unsure: tuple[Question, ...]
    wrong: tuple[Question, ...]
    fits: Fits = field(default_factory=dict)

    @property
    def certain(self) -> Fits:
        return {both: it for both, it in self.fits.items() if it is not None}


def by_code(draft: Draft) -> ByCode:
    """Which are right, which it can't tell, and which are wrong."""
    pairs = [it for it in draft.questions if isinstance(it, Pair)]
    known = answers.fits([(it.left, it.right) for it in pairs])
    verdicts = [
        (it, _of_pair(it, pairs, known) if isinstance(it, Pair) else _verdict(it, draft))
        for it in draft.questions
    ]
    right, unsure, wrong = (
        tuple(it for it, is_right in verdicts if is_right is wanted)
        for wanted in (True, None, False)
    )
    return ByCode(right, unsure, wrong, known)


def _of_pair(pair: Pair, pairs: Sequence[Pair], known: Fits) -> bool | None:
    """Right only if it's also known which other right sides would fit."""
    is_right = known[pair.left, pair.right]
    return (
        None if is_right and any(known[pair.left, it.right] is None for it in pairs) else is_right
    )


def has_false_reason(question: Question) -> bool:
    if isinstance(question, SpotItem):
        # The slip may be repeated to talk about it, although we ask the writer not to.
        return answers.false_sums(question.why.replace(question.lines[question.wrong], ""))
    return answers.false_sums(question.why)


def _verdict(question: Question, draft: Draft) -> bool | None:
    match question:
        case SortItem():
            labels, ids = [it.label for it in draft.groups], [it.id for it in draft.groups]
            return answers.sorted_right(labels, question.text, ids.index(question.group))
        case OrderItem():
            return answers.in_order(question.ask, question.cards)
        case SpotItem():
            return answers.spotted(question.lines, question.wrong, question.fix)
        case QuickItem():
            if answers.has_another_right_one(question.choices, question.answer):
                return False
            right = answers.right_choices(question.ask, question.choices)
            return None if right is None else right == (question.answer,)
        case _:
            return None


async def solve(draft: Draft, unsure: Sequence[Question], ask: Asker, rng: Random) -> Solved:
    # In the writer's order, the answers could be guessed: first all of one nest, then the other.
    mixed = rng.sample(list(unsure), len(unsure))
    parts = await asyncio.gather(*(_solve(draft, it, ask, rng) for it in _in_parts(mixed)))
    return Solved(
        tuple(it for part in parts for it in part.differ),
        {both: it for part in parts for both, it in part.fits.items()},
        sum(it.tokens for it in parts),
    )


async def _solve(draft: Draft, unsure: Sequence[Question], ask: Asker, rng: Random) -> Solved:
    puzzles = [_puzzle(it, draft, rng) for it in unsure]
    reply = await ask(SOLVE, {"title": draft.title} | _sent(puzzles, draft.type))
    differ: list[Question] = []
    found: Fits = {}
    for n, (question, (_, choices, right)) in enumerate(zip(unsure, puzzles, strict=True), 1):
        said = reply.said.get(str(n))
        given = said.get("right") if isinstance(said, dict) else None
        letters = [_LETTERS[choices.index(it)] for it in right]
        if not isinstance(given, list):
            differ.append(question)
        elif isinstance(question, Pair):
            # Another right side may fit as well. Then those two won't be on one table.
            found |= {
                (question.left, it): letter in given
                for letter, it in zip(_LETTERS, choices, strict=False)
            }
            if letters[0] not in given:
                differ.append(question)
        elif given != letters:
            differ.append(question)
    return Solved(tuple(differ), found, reply.tokens)


type _Puzzle = tuple[str, list[str], list[str]]


def _sent(puzzles: Sequence[_Puzzle], type_: GameType) -> dict[str, Any]:
    def lettered(choices: list[str]) -> dict[str, str]:
        return dict(zip(_LETTERS, choices, strict=False))

    if type_ in ("sort", "match"):
        # The same choices for every question, so they're there only once.
        asked = {str(n): it for n, (it, _, _) in enumerate(puzzles, 1)}
        return {"choices": lettered(puzzles[0][1]), "questions": asked}
    each = {
        str(n): {"ask": it, "choices": lettered(choices)}
        for n, (it, choices, _) in enumerate(puzzles, 1)
    }
    return {"questions": each}


def _puzzle(question: Question, draft: Draft, rng: Random) -> _Puzzle:
    """What a player sees, all the choices, and the right ones."""
    match question:
        case SortItem():
            labels = {it.id: it.label for it in draft.groups}
            asked = f'Where does "{question.text}" belong?'
            return asked, list(labels.values()), [labels[question.group]]
        case Pair():
            rights = sorted({it.right for it in draft.questions if isinstance(it, Pair)})
            return f'What goes with "{question.left}"?', rights, [question.right]
        case OrderItem():
            asked = f"{question.ask}. What's the right order?"
            return asked, _mixed(question.cards, rng), list(question.cards)
        case SpotItem():
            lines = list(question.lines)
            return f"{question.ask} Which lines are false?", lines, [lines[question.wrong]]
        case QuickItem():
            choices = list(question.choices)
            return question.ask, choices, [choices[question.answer]]


def _mixed(texts: Sequence[str], rng: Random) -> list[str]:
    return rng.sample(list(texts), len(texts))


def with_reasons(draft: Draft, whole: Draft | None = None) -> dict[str, Any]:
    """`whole` is the game, if `draft` is only a part of it."""
    shown = {}
    for number, it in enumerate(draft.questions, 1):
        asked, _, right = _puzzle(it, whole or draft, Random(number))  # noqa: S311 - only mixes the choices
        words: dict[str, Any] = {"question": asked, "right": right, "reason": it.why}
        if isinstance(it, SpotItem):
            words = {"question": it.ask, "lines": it.lines, "the wrong line": right[0]}
            words |= {"put right": it.fix, "reason": it.why}
        if isinstance(it, QuickItem):
            words |= {"choices": it.choices}
        if it.say:
            words |= {"read aloud": it.say}
        shown[str(number)] = words
    return shown


def faults_in(read: Answer, sent: Collection[str]) -> dict[str, str]:
    """What's wrong, by the number of the question or "title".

    Silence proves nothing. So a question it skipped has a fault too, and if we can't tell which
    question a fault is about, it's no answer at all.
    """
    steps, said = read.said.get("steps"), read.said.get("faults")
    if not isinstance(steps, dict) or not isinstance(said, dict):
        raise NoAnswerError("it didn't say what it did, or if there are faults", read.tokens)
    done = {number for place in steps for number in _NUMBER.findall(place)}
    faults = {number: NOT_CHECKED for number in sent if number not in done}
    for place, fault in said.items():
        places = ["title"] if place.strip().casefold() == "title" else _NUMBER.findall(place)
        if not places or not {*places} <= {*sent, "title"}:
            raise NoAnswerError("it found a fault, but not in a question we sent", read.tokens)
        faults |= dict.fromkeys(places, str(fault))
    return faults
