"""Reads a number, a sum or a measure as a child sees it, exactly: "1 h 30 min", "3/4 of 20".

What it can't read for certain is None. It never guesses, because its answers can overrule the AI's.
"""

import re
from dataclasses import dataclass
from fractions import Fraction

from app.voice.spaced import with_commas

_ONES = [
    "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
    "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen",
    "nineteen",
]  # fmt: skip
_TENS = ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]
_WORDS = {word: n for n, word in enumerate(_ONES)} | {
    word: n * 10 for n, word in enumerate(_TENS, 2)
}
_LARGE = {"hundred": 100, "thousand": 1000, "million": 1_000_000}
_PLACES = {
    "one": 1, "ones": 1, "ten": 10, "tens": 10, "hundred": 100, "hundreds": 100,
    "thousand": 1000, "thousands": 1000, "million": 1_000_000,
}  # fmt: skip
_PARTS = ["half", "third", "quarter", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"]
_SHARES = {
    name: Fraction(1, n)
    for n, word in enumerate(_PARTS, 2)
    for name in (word, f"{word}s")
} | {
    "halves": Fraction(1, 2),
    "twelfth": Fraction(1, 12),
    "twelfths": Fraction(1, 12),
    "hundredth": Fraction(1, 100),
    "hundredths": Fraction(1, 100),
    "thousandth": Fraction(1, 1000),
    "thousandths": Fraction(1, 1000),
}  # fmt: skip

# How large each unit is, next to the smallest of its kind.
_UNITS: dict[str, tuple[str, Fraction]] = {
    name: (kind, Fraction(size))
    for kind, units in {
        "time": {
            "s sec secs second seconds": 1,
            "min mins minute minutes": 60,
            "h hr hrs hour hours": 3600,
            "day days": 86_400,
            "week weeks": 604_800,
            "fortnight fortnights": 1_209_600,
        },
        # A month isn't a fixed number of days, so months and days can't be compared.
        "months": {
            "month months": 1,
            "year years": 12,
            "decade decades": 120,
            "century centuries": 1200,
        },
        "length": {
            "mm millimetre millimetres": 1,
            "cm centimetre centimetres": 10,
            "m metre metres": 1000,
            "km kilometre kilometres": 1_000_000,
        },
        "mass": {"g gram grams": 1, "kg kilogram kilograms": 1000},
        "capacity": {"ml millilitre millilitres": 1, "l litre litres": 1000},
        "£": {"p pence penny": 1, "£ pound pounds": 100},
        "$": {"c cent cents": 1, "$ dollar dollars": 100},
        "rm": {"sen": 1, "rm ringgit": 100},
        "°c": {"°c": 1},
        "°": {"° degree degrees": 1},
    }.items()
    for names, size in units.items()
    for name in names.split()
}
_BEFORE = {"£", "$", "rm"}

_ALIKE = {
    "−": "-", "\u2013": "-", "*": "×", "\u2236": ":", "\u2019": "'",
    "½": " 1/2", "¼": " 1/4", "¾": " 3/4", "⅓": " 1/3", "⅔": " 2/3", "⅕": " 1/5", "⅛": " 1/8",
    "take away": "-", "minus": "-", "subtract": "-", "plus": "+", "add": "+",
    "multiplied by": "×", "times": "×", "lots of": "×", "groups of": "×", "divided by": "÷",
    "per cent": "%", "percent": "%", "squared": "²", "cubed": "³", "twice": "double",
}  # fmt: skip
_ALIKE_FOUND = re.compile(
    "|".join(rf"\b{re.escape(it)}\b" if it[0].isalpha() else re.escape(it) for it in _ALIKE)
)
_WHOLE = r"\d{1,3}(?:[, ]\d{3})+(?![\d])|\d+"
_TOKEN = re.compile(
    rf"""\s*(?:
      (?P<mixed>\d+)\s+(?:and\s+)?(?P<top>\d+)/(?P<bottom>\d+)(?![\d/.])
    | (?P<over>\d+)/(?P<under>\d+)(?![\d/.])
    | (?P<number>(?:{_WHOLE})(?:\.\d+)?)(?![\d.]*\d)
    | (?P<word>[a-z]+|°c|[°£$])
    | (?P<sign>[-+×÷/()%²³,])
    )""",
    re.VERBOSE,
)

_DIGITS = re.compile(r"\d+(?:[.,:/]\d+)*")
_THOUSANDS = re.compile(r"\d{1,3}(?:,\d{3})+")
_A_NUMBER_WORD = f"(?:{'|'.join(sorted([*_WORDS, *_LARGE], key=len, reverse=True))})"
_NUMBER_WORDS = re.compile(rf"\b{_A_NUMBER_WORD}(?:(?: and)? {_A_NUMBER_WORD})*\b")


@dataclass(frozen=True)
class Amount:
    """A number, or a measure in the smallest unit of its kind."""

    value: Fraction
    kind: str | None = None


# (((9³)³)³)³ has more digits than a computer can hold.
_MOST_TO_RAISE = 1_000_000


class _UnreadableError(Exception):
    """Only a reader can tell what this is."""


def tidy(text: str) -> str:
    """One way of writing the same signs and words."""
    text = re.sub(r"(?<=[a-z])-(?=[a-z])", " ", with_commas(text.lower()))
    # "12 divided by 3" is a sum. "12 can be divided by 3" says something about 12.
    text = text.replace("be divided by", "be split by")
    found = _ALIKE_FOUND.sub(lambda it: _ALIKE[it[0]], text).replace("be split by", "be divided by")
    return " ".join(re.sub(r"(?<=[\d)])\s*x\s*(?=[\d(])", " × ", found).split())


def read(text: str) -> Amount | None:
    try:
        return _Reader(_tokens(tidy(text).rstrip(" .!"))).all()
    except (_UnreadableError, ZeroDivisionError):
        return None


def read_number(text: str) -> Fraction | None:
    """Only a number, such as "24" or "twenty-four". Not a sum or a measure."""
    try:
        return _Reader(_tokens(tidy(text).rstrip(" .!"))).only_a_number()
    except (_UnreadableError, ZeroDivisionError):
        return None


def whole_numbers_in(text: str) -> list[int]:
    """All that are somewhere in it, also in words. Not those in 2:30, 3/4 or 0.25."""
    line = tidy(text)
    # "1,000" is one number, and "7,8,9" are three.
    digits = [
        number
        for it in _DIGITS.findall(line)
        for number in ([it.replace(",", "")] if _THOUSANDS.fullmatch(it) else it.split(","))
    ]
    in_words = (read_number(it[0]) for it in _NUMBER_WORDS.finditer(line))
    return [int(it) for it in digits if it.isdecimal()] + [int(it) for it in in_words if it]


def unit(word: str) -> Amount | None:
    """One of a unit: "minutes" is sixty seconds."""
    found = _UNITS.get(word.strip().lower())
    return Amount(found[1], found[0]) if found else None


type _Token = Fraction | str


def _tokens(text: str) -> list[_Token]:
    tokens: list[_Token] = []
    place = 0
    while place < len(text):
        found = _TOKEN.match(text, place)
        if not found:
            raise _UnreadableError
        place = found.end()
        if found["mixed"]:
            part = Fraction(int(found["top"]), int(found["bottom"]))
            tokens.append(int(found["mixed"]) + part)
        elif found["over"]:
            tokens.append(Fraction(int(found["over"]), int(found["under"])))
        elif found["number"]:
            tokens.append(Fraction(re.sub("[, ]", "", found["number"])))
        else:
            tokens.append(found["word"] or found["sign"])
    return tokens


class _Reader:
    """Multiplying and dividing come before adding and taking away, as children learn it."""

    def __init__(self, tokens: list[_Token]) -> None:
        self._tokens = tokens
        self._at = 0

    def all(self) -> Amount:
        whole = self._sum()
        if self._at < len(self._tokens):
            raise _UnreadableError
        return whole

    def only_a_number(self) -> Fraction:
        number = self._number()
        if self._at < len(self._tokens):
            raise _UnreadableError
        return number

    def _next(self) -> _Token | None:
        return self._tokens[self._at] if self._at < len(self._tokens) else None

    def _take(self, *wanted: str) -> str | None:
        token = self._next()
        if isinstance(token, str) and token in wanted:
            self._at += 1
            return token
        return None

    def _sum(self) -> Amount:
        total = self._product()
        is_percentage = self._was_percentage()
        if words := self._take("more", "less", "fewer"):
            if not self._take("than"):
                raise _UnreadableError
            other = self._sum()
            if other.kind != total.kind or self._was_percentage() != is_percentage:
                raise _UnreadableError
            value = total.value if words == "more" else -total.value
            return Amount(other.value + value, total.kind)
        while sign := self._take("+", "-"):
            more = self._product()
            if more.kind != total.kind or self._was_percentage() != is_percentage:
                raise _UnreadableError
            value = more.value if sign == "+" else -more.value
            total = Amount(total.value + value, total.kind)
        return total

    def _was_percentage(self) -> bool:
        """50 + 10% isn't 50 and a tenth, and people don't agree on what it is."""
        return self._tokens[self._at - 1] == "%"

    def _product(self) -> Amount:
        total = self._part()
        while sign := self._take("×", "÷", "/", "of"):
            by = self._part()
            if by.kind and (total.kind or sign in "÷/"):
                raise _UnreadableError
            value = total.value / by.value if sign in "÷/" else total.value * by.value
            total = Amount(value, total.kind or by.kind)
        return total

    def _part(self) -> Amount:
        if self._take("-"):
            part = self._part()
            return Amount(-part.value, part.kind)
        if self._take("double"):
            part = self._part()
            return Amount(2 * part.value, part.kind)
        if self._take("("):
            part = self._sum()
            if not self._take(")"):
                raise _UnreadableError
            return self._raised(part)
        return self._measure()

    def _raised(self, part: Amount) -> Amount:
        sign = self._take("²", "³")
        if not sign:
            return part
        if part.kind or abs(part.value) > _MOST_TO_RAISE:
            raise _UnreadableError
        return Amount(part.value ** (2 if sign == "²" else 3))

    def _measure(self) -> Amount:
        """Such as "7", "25%", "1 h 30 min", "£2.50", "half an hour" or "3 tens and 4 ones"."""
        if money := self._take(*_BEFORE):
            kind, worth = _UNITS[money]
            return Amount(self._number() * worth, kind)
        if self._take("a", "an") and (one := self._unit()):
            return one
        number = self._number()
        if self._take("%"):
            return Amount(number / 100)
        self._take("a", "an")
        size = self._unit()
        if size is None:
            return self._raised(Amount(number))
        total, last = Amount(number * size.value, size.kind), size.value
        while more := self._smaller(size.kind, last):
            total, last = Amount(total.value + more[0], size.kind), more[1]
        return total

    def _smaller(self, kind: str | None, than: Fraction) -> tuple[Fraction, Fraction] | None:
        """The 30 minutes after 1 hour."""
        start = self._at
        self._take("and", ",")
        try:
            number, size = self._number(), self._unit()
        except _UnreadableError:
            size = None
        if size is None or size.kind != kind or size.value >= than:
            self._at = start
            return None
        return number * size.value, size.value

    def _unit(self) -> Amount | None:
        token = self._next()
        if not isinstance(token, str):
            return None
        size = unit(token)
        if size is None and token in _PLACES:
            size = Amount(Fraction(_PLACES[token]))
        if size is None and token in _SHARES:
            size = Amount(_SHARES[token])
        if size:
            self._at += 1
        return size

    def _number(self) -> Fraction:
        token = self._next()
        if isinstance(token, Fraction):
            self._at += 1
            return token
        if self._take("half"):
            return Fraction(1, 2)
        if self._take("quarter"):
            return Fraction(1, 4)
        return self._number_in_words()

    def _number_in_words(self) -> Fraction:
        """Such as "three hundred and six". What follows a hundred is always smaller than it."""
        total, group, seen = 0, 0, False
        while True:
            word = self._next()
            if not isinstance(word, str):
                break
            following = self._tokens[self._at + 1 : self._at + 2]
            if word == "and" and seen and following and following[0] in _WORDS and group % 100 == 0:
                self._at += 1
                continue
            if word in _WORDS and self._fits(group, _WORDS[word], seen):
                group += _WORDS[word]
            elif word == "hundred" and 0 < group < 100:
                group *= _LARGE[word]
            elif word in ("thousand", "million") and group:
                total, group = total + group * _LARGE[word], 0
            else:
                break
            seen = True
            self._at += 1
        if not seen:
            raise _UnreadableError
        return Fraction(total + group)

    @staticmethod
    def _fits(group: int, more: int, seen: bool) -> bool:
        """ "Twenty" then "three" is one number. "Three" then "four" is two."""
        if not seen or group % 100 == 0:
            return True
        return group % 100 >= 20 and group % 10 == 0 and 0 < more < 10
