"""Numbers as English words. "3/4" is "three quarters", and "21st" is "twenty-first"."""

_ONES = [
    "zero",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
    "eleven",
    "twelve",
    "thirteen",
    "fourteen",
    "fifteen",
    "sixteen",
    "seventeen",
    "eighteen",
    "nineteen",
]
_TENS = ["_", "_", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]
_SIZES = ((1_000_000, "million"), (1000, "thousand"), (100, "hundred"))
_LARGEST = 999_999_999
# As teachers say it in a decimal: "nought point two five".
_NOUGHT = "nought"

_NTH = {
    "one": "first",
    "two": "second",
    "three": "third",
    "five": "fifth",
    "eight": "eighth",
    "nine": "ninth",
    "twelve": "twelfth",
}
_ONE_PART = {2: "half", 4: "quarter"}
_TWO_PARTS = {2: "halves"}
_HEARD_WELL = range(2, 7)


def number(written: str) -> str:
    """A number as it's written: "1,250", "3.5" or "007"."""
    whole, _, decimals = written.replace(",", "").partition(".")
    if not decimals:
        return _whole(whole)
    said = _NOUGHT if whole == "0" else _whole(whole)
    return f"{said} point {_digits(decimals, _NOUGHT)}"


def nth(value: int) -> str:
    """Third, twenty-first"""
    said = in_words(value)
    start = max(said.rfind(" "), said.rfind("-")) + 1
    last = said[start:]
    if last.endswith("y"):
        return f"{said[:-1]}ieth"
    return said[:start] + _NTH.get(last, f"{last}th")


def several(value: int) -> str:
    """In counting: "fives", "twenties", "hundreds" """
    said = in_words(value)
    if value in {100, 1000, 1_000_000}:
        said = said.removeprefix("one ")
    if said.endswith("y"):
        return f"{said[:-1]}ies"
    return f"{said}es" if said.endswith("x") else f"{said}s"


def fraction(top: str, bottom: str) -> str:
    """Three quarters, or three over eight.

    From sevenths on, the voice swallows the end: "three tenths" sounds like "three tens". We
    listened to all of them on 2026-12-28.
    """
    if not (top.isdecimal() and bottom.isdecimal() and int(bottom) in _HEARD_WELL):
        return f"{number(top)} over {number(bottom)}"
    return f"{number(top)} {_part(int(bottom), one=int(top) == 1)}"


def mixed(whole: str, top: str, bottom: str) -> str:
    """Two and three quarters, one and a half"""
    said = fraction(top, bottom)
    if said.startswith("one ") and " over " not in said:
        said = with_a(said.removeprefix("one "))
    return f"{number(whole)} and {said}"


def with_a(word: str) -> str:
    return f"{'an' if word.startswith(('a', 'e', 'i', 'o', 'hour')) else 'a'} {word}"


def in_words(value: int) -> str:
    if value < 20:
        return _ONES[value]
    if value < 100:
        tens, ones = divmod(value, 10)
        return _TENS[tens] + (f"-{_ONES[ones]}" if ones else "")
    size, name = next(it for it in _SIZES if value >= it[0])
    many, rest = divmod(value, size)
    said = f"{in_words(many)} {name}"
    if not rest:
        return said
    return f"{said} and {in_words(rest)}" if rest < 100 else f"{said} {in_words(rest)}"


def _whole(digits: str) -> str:
    value = int(digits)
    if value > _LARGEST or (len(digits) > 1 and digits.startswith("0")):
        return _digits(digits, _ONES[0])
    return in_words(value)


def _digits(digits: str, zero: str) -> str:
    return " ".join(_ONES[int(digit)] if int(digit) else zero for digit in digits)


def _part(bottom: int, *, one: bool) -> str:
    name = _ONE_PART.get(bottom) or nth(bottom)
    return name if one else _TWO_PARTS.get(bottom, f"{name}s")
