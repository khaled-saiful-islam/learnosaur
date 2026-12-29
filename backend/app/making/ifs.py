"""Is the IF in this question true? (Computing, MAKE-4)

In a real Year 6 game it was true in 11 of 12 questions. A child who never looked at it, and always
did what comes after THEN, won. So code counts, and what it can't read doesn't count.
"""

import operator
import re
from collections.abc import Callable

_IF = re.compile(r"\bIF\b(.+?)(?:\bTHEN\b|\bELSE\b|[,:?]|\.(?!\d)|$)", re.IGNORECASE)
_NUMBER = r"-?\d+(?:\.\d+)?"
# "score = 8", "Set score to 8", "score is 8", "Start with 8"
_IS = re.compile(rf"\b([a-z]\w*)\s*(?:=|\bto\b|\bis\b)\s*({_NUMBER})", re.IGNORECASE)
_START = re.compile(rf"\bstart(?:s|ing)?\s+(?:with|at|from)\s+({_NUMBER})", re.IGNORECASE)
_JOINED = re.compile(r"\b(AND|OR)\b")

type Test = Callable[[float, float], bool]
_TESTS: tuple[tuple[str, Test], ...] = (
    (r">=|at least|(?:greater|more) than or equal to", operator.ge),
    (r"<=|at most|less than or equal to", operator.le),
    (r">|(?:more|greater|bigger|larger|higher) than|over|above", operator.gt),
    (r"<|(?:less|smaller|lower|fewer) than|under|below", operator.lt),
    (r"(?:a )?multiple of|divisible by", lambda it, by: by != 0 and it % by == 0),
    (r"ends? (?:in|with) (?:an? )?", lambda it, by: it % 10 == by),
    (r"not equal to|not|!=|<>|≠", operator.ne),
    (r"=+|equal to|equals|is|", operator.eq),
)
_COMPARES = tuple(
    (re.compile(rf"\s*(\w+)\s+?(?:is )?(?:{words})\s*({_NUMBER}|\w+)\s*", re.IGNORECASE), test)
    for words, test in _TESTS
)
_EVEN = re.compile(r"\s*(\w+) is (?:an? )?(even|odd)(?: number)?\s*", re.IGNORECASE)
_THE_NUMBER = re.compile(r"\b(?:the|your|this) (?:number|answer|total)\b", re.IGNORECASE)


def is_if_true(question: str) -> bool | None:
    """None if there's no IF, more than one, or one that we can't read"""
    found = _IF.findall(question)
    if len(found) != 1:
        return None
    before = question[: re.search(r"\bIF\b", question, re.IGNORECASE).start()]  # type: ignore[union-attr]
    values = {name.casefold(): float(number) for name, number in _IS.findall(before)}
    if start := _START.search(before):
        values["it"] = float(start[1])
    first, *more = _JOINED.split(_THE_NUMBER.sub("it", found[0]))
    so_far = _test(first, values)
    for word, part in zip(more[::2], more[1::2], strict=True):
        this = _test(part, values)
        if so_far is None or this is None:
            return None
        so_far = (so_far and this) if word == "AND" else (so_far or this)
    return so_far


def _test(condition: str, values: dict[str, float]) -> bool | None:
    if (parity := _EVEN.fullmatch(condition)) and parity[1].casefold() in values:
        return values[parity[1].casefold()] % 2 == (parity[2].casefold() == "odd")
    for compares, test in _COMPARES:
        if said := compares.fullmatch(condition):
            left, right = (_value(it, values) for it in said.groups())
            return None if left is None or right is None else test(left, right)
    return None


def _value(word: str, values: dict[str, float]) -> float | None:
    return float(word) if re.fullmatch(_NUMBER, word) else values.get(word.casefold())
