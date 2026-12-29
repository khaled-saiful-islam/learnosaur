"""What children learn in a later year, so that a game never asks for it (MAKE-5).

It comes from the syllabus, so it works for every subject.
"""

import re
from collections.abc import Collection, Iterable, Iterator, Sequence
from itertools import chain, zip_longest
from typing import Any

from app.making.parts import Goal

# More would hide the goals themselves among what they aren't.
MOST = 8
# A Year 2 game about minutes and hours went on to change one into the other, which is Year 4.
_NEAR = 2
# But a word in capitals, such as IF, is heard of however late it comes.
YEARS_AHEAD = 5
# Numbers, and words that say something
_WORD = re.compile(r"\d+(?:[.,:/]\d+)*|[^\W\d_]{4,}")
_CAPITALS = re.compile(r"\b[A-Z]{2,}\b")


def not_yet(
    goals: Sequence[Goal],
    this_year: Collection[Goal],
    later: Sequence[Collection[Goal]],
    *,
    with_capitals: bool = False,
) -> tuple[str, ...]:
    """The goals of later years in the same topics, in our own words. The next year comes first.

    If there are many, each goal of the game in turn gives the one that shares most words with it:
    that's where a game slips into the next year. One that says nothing new is left out, or the
    game would hear that its own goal is too hard.

    `with_capitals`: after those come the first goals with a new word in capitals, of any topic. IF
    in a game for Year 2 is three years too early.
    """
    found = [words for coming in later[:_NEAR] for words in _of_one_year(goals, this_year, coming)]
    nearest = [*dict.fromkeys(found)][:MOST]
    new_words = _with_new_capitals(this_year, later) if with_capitals else ()
    return tuple(dict.fromkeys([*nearest, *new_words]))


def _with_new_capitals(
    this_year: Collection[Goal], later: Sequence[Collection[Goal]]
) -> Iterator[str]:
    known = {word for it in this_year for word in _capitals(it.words)}
    for goal in chain.from_iterable(later):
        if new := _capitals(goal.words) - known:
            known |= new
            yield goal.words


def too_late(texts: Iterable[str], about: dict[str, Any]) -> str | None:
    """A word in capitals that only a goal of a later year has, if one of these texts has it"""
    now = {word for it in about.get("goals", ()) for word in _capitals(it["words"])}
    later = {word for words in about.get("not_yet", ()) for word in _capitals(words)}
    found = [word for text in texts for word in _CAPITALS.findall(text)]
    return next((it for it in found if it in later - now), None)


def _capitals(words: str) -> set[str]:
    return {*_CAPITALS.findall(words)}


def _of_one_year(
    goals: Sequence[Goal], this_year: Collection[Goal], coming: Collection[Goal]
) -> list[str]:
    known = [_words(it) for it in this_year]
    new = [it for it in coming if not any(_words(it) <= has for has in known)]
    nearest = [_nearest(goal, new) for goal in goals]
    return [it.words for each in zip_longest(*nearest) for it in each if it]


def _nearest(goal: Goal, later: Sequence[Goal]) -> list[Goal]:
    """Those of the same topic. If two share as many words, the first in the list comes first."""
    of_topic = [it for it in later if it.topic == goal.topic]
    return sorted(of_topic, key=lambda it: -len(_words(it) & _words(goal)))


def _words(goal: Goal) -> set[str]:
    """ "Fractions" and "fraction" are one word."""
    return {it.removesuffix("s") for it in _WORD.findall(goal.words.casefold())}
