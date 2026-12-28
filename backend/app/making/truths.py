"""Decides if a line such as "3 × 5 = 16" or "36 is a multiple of 6" is true, by working it out."""

import re
from collections.abc import Callable, Sequence
from fractions import Fraction
from itertools import pairwise
from math import floor, isqrt

from app.making.amounts import Amount, read, read_number, tidy

# None means: this can't be said about such an amount.
type Test = Callable[[Amount], bool | None]

_NEAREST: dict[str, int | Fraction] = {
    "whole number": 1, "whole": 1, "one": 1, "ten": 10, "hundred": 100, "thousand": 1000,
    "tenth": Fraction(1, 10), "hundredth": Fraction(1, 100),
}  # fmt: skip
_COMPARE: dict[str, Callable[[Fraction, Fraction], bool]] = {
    "=": lambda a, b: a == b,
    "≠": lambda a, b: a != b,
    "<": lambda a, b: a < b,
    ">": lambda a, b: a > b,
    "≤": lambda a, b: a <= b,
    "≥": lambda a, b: a >= b,
}
_LESS = r"(?:less|smaller|fewer|shorter|lighter|lower|colder) than"
_MORE = r"(?:more|greater|bigger|larger|longer|heavier|higher|warmer|hotter) than"
_ABOUT_NUMBERS = r"(?:multiples? of|(?:exactly )?divisible by|(?:can )?be divided by|factors? of)"
_SAME = r"(?:(?:worth |exactly )?the same as|equal to|equivalent to|worth)"
_ROUNDED = re.compile(
    r"(?P<what>.+?),? (?:(?:rounds|rounded|is rounded) to (?P<first>.+) to the nearest (?P<to>.+)"
    r"|(?:rounded )?to the nearest (?P<to_2>.+) (?:is|=) (?P<last>.+))"
)


def _whole(amount: Amount) -> int | None:
    return int(amount.value) if amount.kind is None and amount.value.denominator == 1 else None


def _about_whole_numbers(is_so: Callable[[int], bool], up_to: int | None = None) -> Test:
    def test(amount: Amount) -> bool | None:
        number = _whole(amount)
        return None if number is None or (up_to and number > up_to) else is_so(number)

    return test


# These are found by trying, and one very large number would keep every family waiting.
_MOST_TO_TRY = 1_000_000


def _is_prime(number: int) -> bool:
    return number > 1 and all(number % by for by in range(2, isqrt(number) + 1))


def _is_cube(number: int) -> bool:
    return any(n**3 == number for n in range(1, 101))


_KINDS: dict[str, Test] = {
    "odd": _about_whole_numbers(lambda n: n % 2 == 1),
    "even": _about_whole_numbers(lambda n: n % 2 == 0),
    "prime": _about_whole_numbers(_is_prime, _MOST_TO_TRY),
    "composite": _about_whole_numbers(lambda n: n > 1 and not _is_prime(n), _MOST_TO_TRY),
    "square": _about_whole_numbers(lambda n: n > 0 and isqrt(n) ** 2 == n),
    "cube": _about_whole_numbers(_is_cube, _MOST_TO_TRY),
}


def _compared(sign: str, with_: Amount) -> Test:
    def test(amount: Amount) -> bool | None:
        return _COMPARE[sign](amount.value, with_.value) if amount.kind == with_.kind else None

    return test


def _opposite(test: Test) -> Test:
    def is_not(amount: Amount) -> bool | None:
        is_so = test(amount)
        return None if is_so is None else not is_so

    return is_not


def said_about(words: str) -> Test | None:
    """What "a multiple of 6", "odd" or "less than 1/2" says about an amount."""
    words = re.sub(r"^(?:an?|the) (?=\w+(?: numbers?| of)\b)", "", tidy(words).rstrip(" .!?"))
    first, *but_not = re.split(r",? (?:but|and) not ", words)
    if but_not:
        return _this_but_not(first, but_not)
    if words.startswith("not "):
        words = words.removeprefix("not ")
        if re.search(r"\band\b", words) and " both " not in words:
            return None  # "Not divisible by 2 and 5": not by both, or by neither?
        test = said_about(words)
        return _opposite(test) if test else None
    if found := re.fullmatch(rf"({_ABOUT_NUMBERS}) (?:both )?(\S+) and (\S+)", words):
        return _both(said_about(f"{found[1]} {found[2]}"), said_about(f"{found[1]} {found[3]}"))
    if found := re.fullmatch(rf"({_ABOUT_NUMBERS}) (\S+(?:, \S+)*),? or (\S+)", words):
        return _any([said_about(f"{found[1]} {it}") for it in (*found[2].split(", "), found[3])])
    if test := _KINDS.get(re.sub(r" numbers?$", "", words)):
        return test
    if found := re.fullmatch(
        r"(?:multiples? of|(?:exactly )?divisible by|(?:can )?be divided by) (.+?)(?: exactly)?",
        words,
    ):
        by = _number(found[1])
        return _about_whole_numbers(lambda n: n % by == 0) if by else None
    if found := re.fullmatch(r"(?:factors? of|goe?s? into|go into) (.+?)(?: exactly)?", words):
        of = _number(found[1])
        return _about_whole_numbers(lambda n: n != 0 and of % n == 0) if of else None
    if found := re.fullmatch(r"(.+) or (more|over|bigger|less|under|smaller)", words):
        end = read(found[1])
        return (
            _compared("≥" if found[2] in ("more", "over", "bigger") else "≤", end) if end else None
        )
    for sign, pattern in (("<", _LESS), (">", _MORE), ("=", _SAME)):
        if (found := re.fullmatch(rf"{pattern} (.+)", words)) and (than := read(found[1])):
            return _compared(sign, than)
    return None


def _this_but_not(this: str, but_not: list[str]) -> Test | None:
    """ "Divisible by 3 but not by 9". What follows may leave out what the first part said."""
    start = re.match(_ABOUT_NUMBERS, this.removeprefix("not "))

    def said(that: str) -> Test | None:
        test = said_about(that)
        if test is None and start:
            number = re.sub(r"^(?:by|of) ", "", that)
            test = said_about(f"{start[0]} {number}")
        return test

    none_of = _any([said(it) for it in but_not])
    return _both(said_about(this), _opposite(none_of) if none_of else None)


def _both(one: Test | None, other: Test | None) -> Test | None:
    if one is None or other is None:
        return None

    def test(amount: Amount) -> bool | None:
        first, second = one(amount), other(amount)
        return None if first is None or second is None else first and second

    return test


def _any(tests: Sequence[Test | None]) -> Test | None:
    known = [it for it in tests if it]
    if len(known) < len(tests):
        return None

    def test(amount: Amount) -> bool | None:
        verdicts = [it(amount) for it in known]
        return None if None in verdicts else True in verdicts

    return test


def _number(words: str) -> int | None:
    """Only a number: a "multiple of 5 less than 20" isn't a multiple of 15."""
    number = read_number(words)
    return int(number) if number is not None and number.denominator == 1 else None


def rounded(value: Fraction, to: Fraction) -> Fraction | None:
    """Halfway goes up. Below zero, schools don't agree on halfway."""
    steps = value / to
    if value < 0 and steps.denominator == 2:
        return None
    return floor(steps + Fraction(1, 2)) * to


def nearest(words: str) -> Fraction | None:
    """How large the steps are in "to the nearest 10"."""
    words = words.strip()
    if words in _NEAREST:
        return Fraction(_NEAREST[words])
    amount = read(words)
    return amount.value if amount and amount.kind is None and amount.value > 0 else None


def truth(line: str) -> bool | None:
    """None if it can't be worked out."""
    line = tidy(line).rstrip(" .!")
    if found := _ROUNDED.fullmatch(line):
        return _is_rounded(found)
    if re.search("[=≠<>≤≥]", line):
        return _all_true(re.split("([=≠<>≤≥])", line))
    if found := re.fullmatch(r"(.+?) (?:equals|makes) (.+)", line):
        return _all_true([found[1], "=", found[2]])
    if found := re.fullmatch(r"(.+?) (does not |do not |doesn't |don't )?(goe?s? into .+)", line):
        return _said(found[1], found[3], is_not=bool(found[2]))
    if found := re.fullmatch(r"(.+?) (can(?:not|'t| not)?) (be divided by .+)", line):
        return _said(found[1], found[3], is_not=found[2] != "can")
    if found := re.fullmatch(r"(.+?) (?:is|are)(n't)? (.+)", line):
        said = _said(found[1], found[3], is_not=bool(found[2]))
        return _all_true([found[1], "=", found[3]]) if said is None and not found[2] else said
    return None


def _said(what: str, words: str, *, is_not: bool) -> bool | None:
    amount, test = read(what), said_about(f"not {words}" if is_not else words)
    return None if amount is None or test is None else test(amount)


def _all_true(parts: list[str]) -> bool | None:
    amounts = [read(side) for side in parts[::2]]
    known = [it for it in amounts if it]
    if len(known) < len(amounts) or len({it.kind for it in known}) > 1:
        return None
    return all(
        _COMPARE[sign](one.value, other.value)
        for sign, (one, other) in zip(parts[1::2], pairwise(known), strict=True)
    )


def _is_rounded(found: re.Match[str]) -> bool | None:
    what, said = read(found["what"]), read(found["first"] or found["last"])
    to = nearest(found["to"] or found["to_2"])
    if not (what and said and to) or what.kind != said.kind or what.kind:
        return None
    right = rounded(what.value, to)
    return None if right is None else right == said.value
