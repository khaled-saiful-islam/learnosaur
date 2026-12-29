"""Has the questions of a game answered by a model that isn't told the answers (GAME-4).

In Maths one model answers what code can't. In every other subject two models answer everything,
each with a mix of its own, and a question is only right if both of them say what the writer said.
"""

import asyncio
from collections import Counter
from collections.abc import Collection, Mapping, Sequence
from dataclasses import dataclass, field
from itertools import batched
from math import ceil
from random import Random
from string import ascii_uppercase
from typing import Any

from app.games.content import (
    FEWEST_ON_A_TABLE,
    OrderItem,
    Pair,
    Question,
    QuickItem,
    SortItem,
    SpotItem,
)
from app.making.answers import Fits
from app.making.by_code import ByCode
from app.making.checkers import Checkers, code_knows
from app.making.drafts import Draft
from app.making.ilmu import Answer, NoAnswerError
from app.making.parts import GameType
from app.making.prompts import Asker, prompts_for

_MOST_AT_ONCE = 13
# Outside Maths each part has to come back from two models. Smaller ones are faster.
_MOST_IF_TWO_SOLVE = 9
# In matching every question has all the right sides to choose from. With a whole game of them, a
# model thought about each until it was too late. So it's asked about a few pairs at a time, and
# those can lie on one table. With five or more, it's still full when one of them goes.
_MOST_PAIRS = 7
_FEWEST_PAIRS = FEWEST_ON_A_TABLE + 1
# One hard question can keep a model thinking until it's too late, and the next time again. In such
# small parts it only takes two others with it.
_MOST_IN_A_SECOND_TRY = 3
_SECOND_TRY_SECONDS = 12.0
_THOUGHT_TOO_LONG = (
    "somebody who doesn't know your answer thought too long about this one, or about one asked"
    " beside it. Ask something that has one clear answer"
)
# A game can have more than 26 pairs at first.
_LETTERS = [*ascii_uppercase, *(f"A{it}" for it in ascii_uppercase)]


@dataclass(frozen=True)
class Solved:
    differ: Mapping[Question, str] = field(default_factory=dict)
    """Another model answers these differently, or not at all. And what it found, for the writer."""
    fits: Fits = field(default_factory=dict)
    """In matching: what goes with each left side it was asked about"""
    silent: str = ""
    """Why it gave no answer. Then all of these are lost."""


def to_solve(draft: Draft, code: ByCode) -> tuple[Question, ...]:
    """In Maths, only what code can't tell. Elsewhere what code finds right isn't proven yet."""
    return code.unsure if code_knows(draft.subject) else draft.questions


async def solve(
    draft: Draft, unsure: Sequence[Question], by: Checkers, rng: Random, *, is_new: bool = False
) -> Solved:
    """Raises NoAnswerError if one of them gives no answer.

    `is_new`: nobody has laid its pairs on tables yet, so those of one part can have their own.
    """
    if len(by.solve) == 1:
        return await _by_one(draft, unsure, by.solve[0], by, rng)
    # The same few pairs for both, or nobody has seen both of them side by side.
    few = _few_pairs([it for it in unsure if isinstance(it, Pair)], rng) if is_new else []
    each = await by.at_once(*(_by_one(draft, unsure, ask, by, rng, few) for ask in by.solve))
    fits = _joined([it.fits for it in each])
    return Solved(
        _all_that_differ(each),
        # It fits as soon as one of them says so. It only doesn't if none of them left it out.
        {both: it for both, it in fits.items() if it or all(both in one.fits for one in each)},
    )


def what_fits(draft: Draft, solved: Solved, code: ByCode) -> Fits:
    """For the tables: what code and the models found together."""
    if code_knows(draft.subject):
        return solved.fits | code.certain
    return solved.fits | {both: True for both, fits in code.certain.items() if fits}


def _joined(found: Sequence[Fits]) -> Fits:
    """The same left side can be there twice. One yes is enough, whoever says it."""
    together: Fits = {}
    for fits in found:
        together |= fits | {both: True for both, it in together.items() if it}
    return together


def _all_that_differ(found: Sequence[Solved]) -> dict[Question, str]:
    """Two may have found the same, or one of them nothing that we can read."""
    together: dict[Question, list[str]] = {}
    for one in found:
        for question, said in one.differ.items():
            together.setdefault(question, []).append(said)
    return {it: "; ".join(dict.fromkeys(filter(None, all_))) for it, all_ in together.items()}


async def _by_one(
    draft: Draft,
    unsure: Sequence[Question],
    ask: Asker,
    by: Checkers,
    rng: Random,
    few: Sequence[Sequence[Pair]] = (),
) -> Solved:
    # In the writer's order, the answers could be guessed: first all of one nest, then the other.
    mixed = rng.sample(list(unsure), len(unsure))
    most = _MOST_AT_ONCE if code_knows(draft.subject) else _MOST_IF_TWO_SOLVE
    if code_knows(draft.subject):
        parts = await by.at_once(*(_part(draft, it, ask, rng) for it in in_parts(mixed, most)))
    else:
        parted = (
            [(draft.only(it), rng.sample(it, len(it))) for it in few]
            if few
            else [(draft, it) for it in in_parts(mixed, most)]
        )
        tried = await by.at_once(*(_twice(from_, it, ask, rng) for from_, it in parted))
        parts = [part for both in tried for part in both]
        if parts and all(it.silent for it in parts):
            raise NoAnswerError(parts[0].silent)
    return Solved(
        _all_that_differ(parts),
        _joined([it.fits for it in parts]),
    )


def _few_pairs(pairs: Sequence[Pair], rng: Random) -> list[list[Pair]]:
    """In groups that can each be a table: the same side is seldom in one of them twice."""
    if not pairs:
        return []
    count = max(1, min(ceil(len(pairs) / _MOST_PAIRS), len(pairs) // _FEWEST_PAIRS))
    most = ceil(len(pairs) / count)
    groups: list[list[Pair]] = [[] for _ in range(count)]
    often = Counter(side for it in pairs for side in (it.left, it.right))

    def clashes(pair: Pair, group: Sequence[Pair]) -> int:
        return sum(bool({pair.left, pair.right} & {it.left, it.right}) for it in group)

    # Those with a side that's there most often are the hardest to place, so they go first.
    mixed = rng.sample(list(pairs), len(pairs))
    for pair in sorted(mixed, key=lambda it: -max(often[it.left], often[it.right])):
        with_room = [it for it in groups if len(it) < most]
        min(with_room, key=lambda it: (clashes(pair, it), len(it))).append(pair)
    return groups


async def _twice(draft: Draft, unsure: Sequence[Question], ask: Asker, rng: Random) -> list[Solved]:
    """If there's no answer, once more in small parts. Only those that stay silent are lost."""
    first = await _or_silent(draft, unsure, ask, rng)
    if not first.silent:
        return [first]
    small = in_parts(unsure, _MOST_IN_A_SECOND_TRY)
    within = _SECOND_TRY_SECONDS
    return await asyncio.gather(*(_or_silent(draft, it, ask, rng, within) for it in small))


async def _or_silent(
    draft: Draft, unsure: Sequence[Question], ask: Asker, rng: Random, within: float | None = None
) -> Solved:
    try:
        async with asyncio.timeout(within):
            return await _part(draft, unsure, ask, rng)
    except (NoAnswerError, TimeoutError) as error:
        why = str(error) or type(error).__name__
        return Solved(dict.fromkeys(unsure, _THOUGHT_TOO_LONG), silent=why)


async def _part(draft: Draft, unsure: Sequence[Question], ask: Asker, rng: Random) -> Solved:
    puzzles = [puzzle(it, draft, rng) for it in unsure]
    if not code_knows(draft.subject):
        puzzles = _with_mixed_choices(puzzles, draft.type, rng)
    prompt = prompts_for(draft.subject).solve
    reply = await ask(prompt, {"title": draft.title} | _sent(puzzles, draft.type))
    given = [_letters_in(reply, n, it) for n, (_, it, _) in enumerate(puzzles, 1)]
    if not code_knows(draft.subject) and all(it is None for it in given):
        raise NoAnswerError("it answered none of the questions")
    differ: dict[Question, str] = {}
    found: list[Fits] = []
    for question, (_, choices, right), said in zip(unsure, puzzles, given, strict=True):
        letters = [_LETTERS[choices.index(it)] for it in right]
        if said is None:
            differ[question] = ""
        elif isinstance(question, Pair):
            # Another right side may fit as well. Then those two won't be on one table.
            lettered = zip(_LETTERS, choices, strict=False)
            found.append({(question.left, it): letter in said for letter, it in lettered})
            if letters[0] not in said:
                differ[question] = _found(said, choices)
        elif said != letters:
            differ[question] = _found(said, choices)
    return Solved(differ, _joined(found))


def _found(letters: Sequence[str], choices: Sequence[str]) -> str:
    if not letters:
        return "without knowing your answer, somebody found none of them right"
    texts = " / ".join(choices[_LETTERS.index(it)] for it in letters)
    return f"without knowing your answer, somebody found these right: {texts}"


def _letters_in(reply: Answer, number: int, choices: Sequence[str]) -> list[str] | None:
    """None if it skipped this question, or if we can't read all it says about it.

    "c" or "C: young" isn't nothing: it may be a second right answer.
    """
    said = reply.said.get(str(number))
    letters = said.get("right") if isinstance(said, dict) else None
    sent = _LETTERS[: len(choices)]
    if not isinstance(letters, list) or any(it not in sent for it in letters):
        return None
    return letters


def in_parts[T](things: Collection[T], most: int = _MOST_AT_ONCE) -> list[tuple[T, ...]]:
    """All about as long. The parts are asked at the same time, so it goes faster."""
    if not things:
        return []
    count = ceil(len(things) / most)
    return list(batched(things, ceil(len(things) / count), strict=False))


type Puzzle = tuple[str, list[str], list[str]]


def _has_the_same_choices(type_: GameType) -> bool:
    return type_ in ("sort", "match")


def _sent(puzzles: Sequence[Puzzle], type_: GameType) -> dict[str, Any]:
    def lettered(choices: list[str]) -> dict[str, str]:
        return dict(zip(_LETTERS, choices, strict=False))

    if _has_the_same_choices(type_):
        # The same choices for every question, so they're there only once.
        asked = {str(n): it for n, (it, _, _) in enumerate(puzzles, 1)}
        return {"choices": lettered(puzzles[0][1]), "questions": asked}
    each = {
        str(n): {"ask": it, "choices": lettered(choices)}
        for n, (it, choices, _) in enumerate(puzzles, 1)
    }
    return {"questions": each}


def _with_mixed_choices(puzzles: Sequence[Puzzle], type_: GameType, rng: Random) -> list[Puzzle]:
    """So two models never get the same letter for the same reason, such as always the first."""
    if _has_the_same_choices(type_):
        choices = _mixed(puzzles[0][1], rng)
        return [(asked, choices, right) for asked, _, right in puzzles]
    return [(asked, _mixed(choices, rng), right) for asked, choices, right in puzzles]


def puzzle(question: Question, draft: Draft, rng: Random) -> Puzzle:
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
            # The child takes the fix for the truth, so nothing may be wrong with it either.
            lines = _mixed([*question.lines, question.fix], rng)
            # "I has a cat." isn't false, and it's still the wrong line.
            which = "false" if code_knows(draft.subject) else "wrong"
            slip = question.lines[question.wrong]
            return f"{question.ask} Which lines are {which}?", lines, [slip]
        case QuickItem():
            choices = list(question.choices)
            return question.ask, choices, [choices[question.answer]]


def _mixed(texts: Sequence[str], rng: Random) -> list[str]:
    return rng.sample(list(texts), len(texts))
