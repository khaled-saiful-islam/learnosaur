"""Matching: whether a child can join a pair with only the screen in front of them (GAME-4).

"4 + ?" goes with any number until something says what it makes. And 3 goes with 7 only under a
title such as "Pairs that make 10", which is on the screen all the time.
"""

import re
from dataclasses import replace
from fractions import Fraction
from typing import Literal

from app.games.content import Pair
from app.making.amounts import read, read_number, tidy
from app.making.answers import GAP, total
from app.making.checkers import code_knows
from app.making.drafts import Draft

type Unclear = Literal["gap", "same", "title", "base", "letter"]

_NUMBER_OR_GAP = rf"(?:\d+(?:[.,/]\d+)*|{GAP.pattern})"
_ONLY_A_SUM = re.compile(rf"{_NUMBER_OR_GAP}(?: ?[-+×÷] ?{_NUMBER_OR_GAP})+")
_SIGN = re.compile(r"[-+×÷=<>]")
_IN_A_TITLE = re.compile(r"\d+(?:[.,/]\d+)*|[a-z]+")
_A_NUMBER = "(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty)"
_SAYS_HOW = re.compile(
    r"\d|\b(?:round|near|doubl|hal[fv]|twice|tripl|squared?\b|cubed?\b|tens?\b|hundred|thousand"
    # "One more" and "Add four", but not "Two friends" or "More dino eggs"
    rf"|{_A_NUMBER} (?:more|less|fewer|times|bigger|smaller|greater)\b"
    rf"|(?:add|plus|minus|less|times|by|makes?|to|away|subtract) {_A_NUMBER}\b)"
)


def has_open_gap(text: str) -> bool:
    """ "4 + ?" without what it makes"""
    line = tidy(text)
    return bool(_ONLY_A_SUM.fullmatch(line) and GAP.search(line))


def unclear(pair: Pair, draft: Draft) -> Unclear | None:
    """Why a child can't know that these two belong together."""
    if has_open_gap(pair.left) or has_open_gap(pair.right):
        return "gap"
    if not code_knows(draft.subject):
        # 5 with 101, or "hello" with "HELLO": whether the title explains it, a reader has to say.
        return "same" if pair.left.split() == pair.right.split() else None
    if not _are_the_same(pair) and not _are_two_numbers(pair):
        return None
    makes = _total(draft)
    if makes is not None:
        return None if makes in _numbers_in(draft.title) else "title"
    if _are_the_same(pair):
        return "same"
    return None if _SAYS_HOW.search(draft.title.casefold()) else "title"


def named(draft: Draft) -> Draft:
    """With a title that says what every two numbers make, if its own doesn't."""
    is_about_sums = draft.type == "match" and code_knows(draft.subject)
    makes = _total(draft) if is_about_sums else None
    if makes is None or makes in _numbers_in(draft.title):
        return draft
    has_fractions = any("/" in it.left + it.right for it in draft.questions if isinstance(it, Pair))
    return replace(draft, title=f"Two that make {_written(makes, as_fraction=has_fractions)}")


def _total(draft: Draft) -> Fraction | None:
    return total([(it.left, it.right) for it in draft.questions if isinstance(it, Pair)])


def _are_the_same(pair: Pair) -> bool:
    """Also "a cat" and "A  Cat". But "a" and "A" can be a pair."""
    one, other = (" ".join(it.split()) for it in (pair.left, pair.right))
    return one == other or (len(one) > 1 and one.casefold() == other.casefold())


def _are_two_numbers(pair: Pair) -> bool:
    """With nothing to work out, and not worth the same"""
    one, other = read(pair.left), read(pair.right)
    is_plain = not (_SIGN.search(tidy(pair.left)) or _SIGN.search(tidy(pair.right)))
    return bool(one and other and is_plain and one != other)


def _numbers_in(title: str) -> set[Fraction | None]:
    return {read_number(it) for it in _IN_A_TITLE.findall(tidy(title))}


def _written(number: Fraction, *, as_fraction: bool) -> str:
    decimal = f"{float(number):.6g}"
    return str(number) if as_fraction or Fraction(decimal) != number else decimal
