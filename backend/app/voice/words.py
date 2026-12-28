"""What the voice is given to say.

ILMU's voice knows many languages. A bare "14" comes out in Malay, and "3 × 4" too, so numbers
and signs are always written as English words first (D-23).
"""

import re
from typing import Any

from app.games.content import GameContent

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

_SIGNS = {
    "×": "times",
    "÷": "divided by",
    "+": "plus",
    "\N{MINUS SIGN}": "take away",
    "=": "equals",
    "<": "is less than",
    ">": "is more than",
    "%": "percent",
}
_SIGN = re.compile("|".join(map(re.escape, _SIGNS)))
# A hyphen takes away only between two numbers, with spaces: "20 - 6", not "3-digit".
_HYPHEN = re.compile(r"(?<=\d) - (?=\d)")
_NUMBER = re.compile(r"(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?")
_FIRST_LETTER = re.compile(r"(?:^|(?<=[.!?] ))[a-z]")

# These name things for the screen, so nobody reads them.
_NOT_READ = {"id", "group", "type"}


def aloud(text: str) -> str:
    """The same text, with numbers and signs as words: "3 × 4" is "three times four"."""
    text = _HYPHEN.sub(f" {_SIGNS['\N{MINUS SIGN}']} ", text)
    text = _SIGN.sub(lambda sign: f" {_SIGNS[sign[0]]} ", text)
    return " ".join(_NUMBER.sub(_number, text).split())


def sentence(text: str) -> str:
    """As the voice gets it. Without the capital and the full stop, "18" sounded like "add in"."""
    said = _FIRST_LETTER.sub(lambda letter: letter[0].upper(), aloud(text))
    return said if said.endswith((".", "!", "?", "…")) else f"{said}."


def words_in(content: GameContent) -> frozenset[str]:
    """Every text of a game that someone could ask to hear."""
    return frozenset(_texts(content.model_dump(mode="json", exclude_none=True)))


def _number(found: re.Match[str]) -> str:
    whole, decimals = found[1].replace(",", ""), found[2]
    said = _whole_number(whole)
    return f"{said} point {_digit_by_digit(decimals)}" if decimals else said


def _whole_number(digits: str) -> str:
    number = int(digits)
    if number > _LARGEST or (len(digits) > 1 and digits.startswith("0")):
        return _digit_by_digit(digits)
    return _in_words(number)


def _digit_by_digit(digits: str) -> str:
    return " ".join(_ONES[int(digit)] for digit in digits)


def _in_words(number: int) -> str:
    if number < 20:
        return _ONES[number]
    if number < 100:
        tens, ones = divmod(number, 10)
        return _TENS[tens] + (f"-{_ONES[ones]}" if ones else "")
    size, name = next(it for it in _SIZES if number >= it[0])
    many, rest = divmod(number, size)
    said = f"{_in_words(many)} {name}"
    if not rest:
        return said
    return f"{said} and {_in_words(rest)}" if rest < 100 else f"{said} {_in_words(rest)}"


def _texts(part: Any) -> list[str]:
    if isinstance(part, str):
        return [part]
    if isinstance(part, list):
        return [text for item in part for text in _texts(item)]
    if isinstance(part, dict):
        return [
            text for name, item in part.items() if name not in _NOT_READ for text in _texts(item)
        ]
    return []
