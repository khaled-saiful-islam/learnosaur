"""How numbers, signs and short forms are said, from the first rule to the last.

Each rule leaves words behind, and the rules below it don't touch those.
"""

import re
import unicodedata
from collections.abc import Callable

from app.voice.measures import (
    COIN,
    SURELY_A_UNIT,
    UNIT,
    UNIT_OR_WORD,
    clock_time,
    lone_coin,
    lone_unit,
    money,
    part_of,
    quantity,
)
from app.voice.numbers import fraction, mixed, nth, number, several
from app.voice.spaced import SPACED

type _Found = re.Match[str]
type Rule = tuple[re.Pattern[str], str | Callable[[_Found], str]]

_MINUS = "\N{MINUS SIGN}"
_DASH = "[-\N{EN DASH}]"
_SIGNS = {
    "×": "times",
    "÷": "divided by",
    "+": "plus",
    _MINUS: "take away",
    "=": "equals",
    "≠": "is not equal to",
    "≈": "is about",
    "<": "is less than",
    ">": "is more than",
    "≤": "is less than or equal to",
    "≥": "is more than or equal to",
    "→": "goes to",
    "%": "percent",
    "&": "and",
    "²": "squared",
    "³": "cubed",
}
# These stand between two amounts. A percent sign doesn't.
_JOIN = f"[-×÷+{_MINUS}=≠≈<>≤≥]"
_WHOLE = r"(?:\d{1,3}(?:,\d{3})+(?!\d)|\d+)"
_NUMBER = rf"{_WHOLE}(?:\.\d+)?"
_EMPTY = r"(?:_{2,}|[□▢☐⬜])"
_BLANK = rf"(?:\?|{_EMPTY})"
# "A 3 m rope" is three meter long, and "a 3 m by 4 m room" three meters by four.
_THING = r"(?!(?:and|are|away|but|deep|for|from|high|less|long|more|than|tall|wide)\b)[a-z]{3,}"
_NOT_IN_A_WORD = r"(?<![\w'\N{RIGHT SINGLE QUOTATION MARK}])"
_NOT_GOING_ON = r"(?![\w'\N{RIGHT SINGLE QUOTATION MARK}])"
_MONTH = "January|February|March|April|May|June|July|August|September|October|November|December"
# "★" is only a star, however it's drawn.
_HOW_DRAWN = re.compile(r"\b(?:black|white|heavy|medium|small|large|up-pointing|symbol)\b")


def _bracket(found: _Found) -> str:
    """In a sum, brackets are said. Around an aside or a point on a grid, they're a pause."""
    inside, text = found[1].strip(), found.string
    before, after = text[: found.start()], text[found.end() :].lstrip()
    joined = re.search(rf"(?:{_JOIN}\s*|\d)$", before) or re.match(rf"{_JOIN}|[²³]", after)
    if not joined:
        return f", {inside},"
    is_one_number = re.fullmatch(rf"[-{_MINUS}]?{_NUMBER}", inside)
    return f" {inside} " if is_one_number else f" open bracket {inside} close bracket "


def _dash(found: _Found) -> str:
    """ "20-6" is a sum, and "10-15" goes from one to the other."""
    first, second = (float(found[name].replace(",", "")) for name in ("first", "second"))
    is_sum = "=" in found.string or first >= second
    return f"{found['first']} {_MINUS if is_sum else 'to'} "


def _word_to_find(found: _Found) -> str:
    """In a sum it's a number, also in "___ g + 5 g"."""
    return found[0] if re.search(_JOIN, found.string) else " blank "


def _missing(found: _Found) -> str:
    """ "6 + ? = 10" is "six plus what equals ten"."""
    is_last = not found.string[found.end() :].strip()
    return " what?" if is_last else " what "


def _date(found: _Found) -> str:
    day = int(found["day"])
    if not 1 <= day <= 31:
        return found[0]
    return f"{found['the'] or 'the '}{nth(day)} of {found['month']}"


def _amount(found: _Found) -> str:
    """ "5 m" is five metres, but not after "If m = 3"."""
    short = found["unit"]
    letter = short.upper()
    if len(short) == 1 and re.search(rf"\b{letter} ?{_JOIN}|{_JOIN} ?{letter}\b", found.string):
        return f"{number(found['much'])} {letter}"
    return quantity(found["much"], short)


def _picture(found: _Found) -> str:
    name = _HOW_DRAWN.sub("", unicodedata.name(found[0][0], "").lower())
    return "" if name.startswith("regional") else f" {name} "


def _rule(pattern: str, said: str | Callable[[_Found], str]) -> Rule:
    return re.compile(pattern), said


_ONE_WAY_OF_WRITING = (
    _rule("[¼-¾⅐-⅞]", lambda it: f" {unicodedata.normalize('NFKD', it[0])}"),
    _rule("\N{FRACTION SLASH}", "/"),
    _rule(r"(?<=\d)[\N{NO-BREAK SPACE}\N{THIN SPACE}\N{NARROW NO-BREAK SPACE}](?=\d{3})", ""),
    _rule(SPACED, lambda it: it[0].replace(" ", "")),
    _rule(r"\(([^()]*)\)", _bracket),
    # Below zero, and taking away
    _rule(rf"(?<![\w)%°.])[-{_MINUS}](?=(?:{COIN})?\d)", "minus "),
    _rule(rf"(?P<first>{_NUMBER}){_DASH}(?=(?P<second>{_NUMBER}))", _dash),
    _rule(rf"(\d ?{UNIT}|[\d)%°]) {_DASH} (?=\?|(?:{COIN})?\d)", rf"\1 {_MINUS} "),
    _rule(r"(?<=\d) ?[x*] ?(?=[\d?])", " × "),
    _rule(r"(?<=\d) / (?=\d)", " ÷ "),
    _rule(r"(?<=\d) ?[rR] ?(?=\d)", " remainder "),
    # A word to find. "Yesterday I what my toy" isn't how anyone reads that.
    _rule(r"(?:^|(?<=[A-Za-z])|(?<=[A-Za-z] ))_{2,}(?=[.!?]|$| ?[A-Za-z])", _word_to_find),
    # A number to find
    _rule(
        rf"(?:{_EMPTY}|(?<=[=]) ?\?) ?({UNIT})", lambda it: f" what {lone_unit(it[1], one=False)}"
    ),
    _rule(rf"(?<=\d)/{_EMPTY}", " over what "),
    _rule(rf"{_EMPTY}/(?=\d)", " what over "),
    _rule(rf"(?:^|(?<=, )|(?<={_JOIN} )|(?<!or {_JOIN})(?<={_JOIN})){_BLANK}", _missing),
    _rule(rf"(?<!\S){_BLANK}(?= ?(?:{_JOIN}|\d))", _missing),
    _rule(r"(?<=\w )\?(?= [a-z])", "what"),
    _rule(rf"{_EMPTY}|_", " what "),
    # A letter in a sum is said by its name.
    _rule(rf"(?<!\d ){_NOT_IN_A_WORD}[a-z](?= ?{_JOIN})", lambda it: it[0].upper()),
    _rule(rf"(?:(?<={_JOIN})|(?<={_JOIN} ))[a-z]{_NOT_GOING_ON}", lambda it: it[0].upper()),
    _rule(r"\b([NS])([EW])\b", r"\1 \2"),
)

_CLOCK = _rule(
    r"(?<![\d:.])(?P<hour>[01]?\d|2[0-3]):(?P<minute>[0-5]\d)(?![\d:])"
    r"(?: ?(?P<half>[ap])(?:m\b|\.m\.?))?",
    lambda it: clock_time(it["hour"], it["minute"], it["half"]),
)
# "10:15" is a time, but not in these.
_ABOUT_RATIOS = re.compile(r"\bratios?\b", re.IGNORECASE)

# "101" is a hundred and one, but not in binary.
_ABOUT_BINARY = re.compile(r"\bbinary\b", re.IGNORECASE)
_ZEROS_AND_ONES = _rule(
    r"(?<![\d.,])[01]{2,}(?![\d,]|\.\d)", lambda it: " ".join(number(digit) for digit in it[0])
)

_NUMBERS = (
    _rule(
        r"(?<![\d.])(?P<hour>1[0-2]|[1-9])(?:\.(?P<minute>[0-5]\d))? ?(?P<half>[ap])(?:m\b|\.m\.?)",
        lambda it: clock_time(it["hour"], it["minute"] or "00", it["half"]),
    ),
    _rule(r"(?<=\d):(?=\d)|(?<=\d) : (?=\d)", " to "),
    _rule(
        rf"(?P<the>\b[Tt]he )?\b(?P<day>\d{{1,2}})(?:st|nd|rd|th)?(?: of)? (?P<month>{_MONTH})\b",
        _date,
    ),
    _rule(
        rf"(?<!\w)(?P<coin>{COIN}) ?(?P<much>{_NUMBER})", lambda it: money(it["coin"], it["much"])
    ),
    _rule(r"(?<![\d,.])(\d+)(?:st|nd|rd|th)\b", lambda it: nth(int(it[1]))),
    _rule(rf"(?<![\d,.])({_WHOLE})s\b", lambda it: several(int(it[1].replace(",", "")))),
    # Fractions
    _rule(r"(?<![\d/.,])(?<!\d )1/2 (?=an? )", "half "),
    _rule(
        rf"(?<![\d/.,])(?:({_WHOLE}) (?:and )?)?(\d+)/(\d+)(?![\d/]) ?({UNIT_OR_WORD})",
        lambda it: part_of(it[1], it[2], it[3], it[4]),
    ),
    _rule(rf"(?<![\d/.,])({_WHOLE}) (\d+)/(\d+)(?![\d/])", lambda it: mixed(it[1], it[2], it[3])),
    _rule(rf"(?<![\d/.,])({_NUMBER})/({_NUMBER})(?![\d/])", lambda it: fraction(it[1], it[2])),
    # Units
    _rule(rf"(?<=[a-z]{{3}})/(?={UNIT})", " per "),
    _rule(
        rf"(?P<a>\b(?:[Aa]n?|[Tt]he|[Ee]ach) )(?P<much>{_NUMBER}) ?(?![pc]\b)(?P<unit>{UNIT})"
        rf"(?= {_THING})",
        lambda it: f"{it['a']}{number(it['much'])} {lone_unit(it['unit'], one=True)}",
    ),
    _rule(rf"(?<!\w)(?P<much>{_NUMBER}) ?(?P<unit>{UNIT})", _amount),
    _rule(
        rf"(?<!\w)((?:an?|one|each|per) )({UNIT})", lambda it: it[1] + lone_unit(it[2], one=True)
    ),
    _rule(r"\b((?:[Hh]ow many|in|into) )([gml])\b", lambda it: it[1] + lone_unit(it[2], one=False)),
    _rule(rf"(?<!\w){SURELY_A_UNIT}", lambda it: lone_unit(it[0], one=False)),
    _rule(rf"(?<!\w)(?:{COIN})(?!\w)", lambda it: lone_coin(it[0])),
    # "2n" and "3D"
    _rule(r"(?<=\d)[a-z]\b", lambda it: f" {it[0].upper()}"),
    _rule(r"(?<=\d)(?=[A-Za-z])", " "),
    _rule(_NUMBER, lambda it: number(it[0])),
)

_THE_REST = (
    _rule("|".join(map(re.escape, _SIGNS)), lambda it: f" {_SIGNS[it[0]]} "),
    _rule(
        "[\N{LEFTWARDS ARROW}-\u2bff\U0001f000-\U0001faff]"
        "[\N{VARIATION SELECTOR-16}\N{ZERO WIDTH JOINER}\U0001f3fb-\U0001f3ff]*",
        _picture,
    ),
    _rule("[/()]", " "),
    # The commas around what was between brackets
    _rule(r",(?=[.,;:!?]|\s*$)|^\s*,", ""),
    _rule(r"\s+(?=[.,;:](?:\s|$))", ""),
    _rule(r",(?=[a-z])", ", "),
)


def rules_for(text: str) -> tuple[Rule, ...]:
    clock = () if _ABOUT_RATIOS.search(text) else (_CLOCK,)
    binary = (_ZEROS_AND_ONES,) if _ABOUT_BINARY.search(text) else ()
    return (*binary, *_ONE_WAY_OF_WRITING, *clock, *_NUMBERS, *_THE_REST)
