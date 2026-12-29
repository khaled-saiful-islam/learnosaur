"""What children learn in a later year, so that a game never asks for it (MAKE-5).

It comes from the syllabus, so it works for every subject.
"""

import re
from collections.abc import Collection, Sequence
from itertools import zip_longest

from app.making.parts import Goal

# More would hide the goals themselves among what they aren't.
MOST = 8
# A Year 2 game about minutes and hours went on to change one into the other, which is Year 4.
YEARS_AHEAD = 2
# Numbers, and words that say something
_WORD = re.compile(r"\d+(?:[.,:/]\d+)*|[^\W\d_]{4,}")


def not_yet(
    goals: Sequence[Goal], this_year: Collection[Goal], later: Sequence[Collection[Goal]]
) -> tuple[str, ...]:
    """The goals of later years in the same topics, in our own words. The next year comes first.

    If there are many, each goal of the game in turn gives the one that shares most words with it:
    that's where a game slips into the next year. One that says nothing new is left out, or the
    game would hear that its own goal is too hard.
    """
    found = [words for coming in later for words in _of_one_year(goals, this_year, coming)]
    return tuple(dict.fromkeys(found))[:MOST]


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
