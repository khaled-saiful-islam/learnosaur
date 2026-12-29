"""A pyramid can stand on a triangle, a square or any other shape with straight sides (GAME-4).

So nobody can say how many corners it has until they know which. The same goes for a prism.
"""

import re
from collections.abc import Iterator, Sequence

from app.games.content import OrderItem, Pair, Question, QuickItem, SortItem, SpotItem

_SHAPE = (
    r"(?:triang(?:le|ular)|square|rectang(?:le|ular)|(?:pent|hex|hept|oct|dec)agon(?:al)?"
    r"|\d+[- ]sided)s?"
)
_SOLID = r"(?:pyramid|prism)s?"
_ANY = re.compile(rf"\b{_SOLID}\b")
_NAMED = re.compile(rf"\b{_SHAPE}(?:[- ]based)? {_SOLID}\b")
_THE_SAME = re.compile(rf"\b(?:the|this|that) {_SOLID}\b")
_SAYS_THE_BASE = re.compile(
    rf"\b{_SHAPE} (?:bases?|ends?)\b|\bon an? {_SHAPE}\b"
    rf"|\b(?:bases?|ends?)(?: of (?:an?|the) {_SOLID})? (?:is|are) (?:an? )?{_SHAPE}\b"
)
# All of them have 4 corners or more, and no curved faces. So for "1 curved face" any will do.
_COUNTED = re.compile(
    r"\b(?:how many|number of|more|most|fewer|fewest|least|as many|same number of"
    r"|[4-9]|[1-9]\d+|four|five|six|seven|eight|nine|ten|eleven|twelve)"
    r" (?:(?!curved)\w+ ){0,2}(?:corners?|vertex|vertices|faces?|edges?|sides?)\b"
)


def needs_its_base(question: Question, nests: Sequence[str] = ()) -> bool:
    """Whether it counts the corners, faces or edges of just "a pyramid" or "a prism"."""
    return any(
        _COUNTED.search(text) and _is_any(text)
        for text in map(str.casefold, _read_together(question, nests))
        if not _SAYS_THE_BASE.search(text)
    )


def _is_any(text: str) -> bool:
    """ "The pyramid" is the one that was named before, if there was one."""
    others, named = _NAMED.subn("", text)
    return bool(_ANY.search(_THE_SAME.sub("", others) if named else others))


def _read_together(question: Question, nests: Sequence[str]) -> Iterator[str]:
    """What's asked, with each answer by itself: "Which has 5 faces? A pyramid"."""
    match question:
        case SortItem():
            yield from (f"{question.text}. {nest}" for nest in nests)
        case Pair():
            yield f"{question.left}. {question.right}"
        case OrderItem():
            yield from (f"{question.ask}. {card}" for card in question.cards)
        case SpotItem():
            yield from (f"{question.ask} {line}" for line in (*question.lines, question.fix))
        case QuickItem():
            yield from (f"{question.ask} {choice}" for choice in question.choices)
