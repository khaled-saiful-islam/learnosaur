"""Whole numbers above what children of this year work with (MAKE-5).

The writer and the reader get told too, and still let 806 + 195 = 1001 through in Year 3.
"""

import re
from collections.abc import Iterable, Iterator, Mapping

from app.games.content import Question, texts_of
from app.making.amounts import read, unit, whole_numbers_in

# From Year 4 on there's no such end.
_UP_TO = {1: 20, 2: 100, 3: 1000}
_WORD = re.compile(r"[^\W\d_]{2,}")
# An hour has 60 minutes and a litre 1000 ml, whatever the year.
_MEASURING = re.compile(
    r"\b(?:area|calendar|capacity|clock|coin|distance|length|mass|measur(?:e|ing)|money|notes"
    r"|perimeter|scale|temperature|time(?!s\b)|timetable|weight)s?\b"
)
_SIDES = re.compile("[=≠<>]")


def goes_above(question: Question, year: int, goals: Mapping[str, str]) -> int | None:
    """How far this year goes, if the question goes further and its goal doesn't need that.

    `goals` are the words of each goal of the game, by its code.
    """
    its_own = goals.get(question.goal or "")
    most = goes_up_to(year, [its_own] if its_own else goals.values())
    if most is None:
        return None
    return most if any(it > most for text in texts_of(question) for it in _numbers(text)) else None


def goes_up_to(year: int, goals: Iterable[str]) -> int | None:
    """The largest whole number for these goals, in their own words. None if there's no such end."""
    most = _UP_TO.get(year)
    return None if most is None or any(_needs_larger(it, most) for it in goals) else most


def _needs_larger(goal: str, most: int) -> bool:
    words = goal.casefold()
    is_about_units = _MEASURING.search(words) or any(unit(it) for it in _WORD.findall(words))
    return bool(is_about_units) or any(it > most for it in whole_numbers_in(goal))


def _numbers(text: str) -> Iterator[int]:
    """Those that are written there, and what each sum in it makes"""
    yield from whole_numbers_in(text)
    for side in _SIDES.split(text):
        amount = read(side)
        if amount and amount.kind is None and amount.value.denominator == 1:
            yield int(amount.value)
