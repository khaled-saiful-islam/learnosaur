"""Units, money and clock times as English words. "5 cm" is "five centimeters"."""

import re
from dataclasses import dataclass

from app.voice.numbers import fraction, in_words, mixed, number, with_a


@dataclass(frozen=True)
class Unit:
    one: str
    more: str
    few: str | None = None
    """For 2 to 9, if that's another word"""

    def for_(self, count: int) -> str:
        if count == 1:
            return self.one
        return self.few if self.few and count in range(2, 10) else self.more


def _unit(one: str, more: str | None = None) -> Unit:
    return Unit(one, more or f"{one}s")


# Nobody sees this spelling. ILMU's voice makes "one metre" sound like "one mitra".
_LENGTHS = {"mm": "millimeter", "cm": "centimeter", "m": "meter", "km": "kilometer"}
# And "five pence" like "five pencils".
_PENNY = Unit("penny", "pence", few="pennies")
_UNITS = {
    **{short: _unit(name) for short, name in _LENGTHS.items()},
    **{f"{short}²": _unit(f"square {name}") for short, name in _LENGTHS.items()},
    **{f"{short}³": _unit(f"cubic {name}") for short, name in _LENGTHS.items()},
    "km/h": _unit("kilometer per hour", "kilometers per hour"),
    "m/s": _unit("meter per second", "meters per second"),
    "g": _unit("gram"),
    "kg": _unit("kilogram"),
    "ml": _unit("millilitre"),
    "l": _unit("litre"),
    "L": _unit("litre"),
    "s": _unit("second"),
    "sec": _unit("second"),
    "secs": _unit("second"),
    "min": _unit("minute"),
    "mins": _unit("minute"),
    "h": _unit("hour"),
    "hr": _unit("hour"),
    "hrs": _unit("hour"),
    "°C": _unit("degree Celsius", "degrees Celsius"),
    "°F": _unit("degree Fahrenheit", "degrees Fahrenheit"),
    "°": _unit("degree"),
    "p": _PENNY,
    "c": _unit("cent"),
}
# After a fraction these are written out as well: "1/2 hour" is "half an hour".
_WRITTEN_OUT = {
    name: unit for unit in _UNITS.values() if " " not in unit.one for name in (unit.one, unit.more)
}


def _any_of(names: list[str]) -> str:
    return "|".join(re.escape(it) for it in sorted(names, key=len, reverse=True))


UNIT = rf"(?:{_any_of(list(_UNITS))})(?![\w²³])"
UNIT_OR_WORD = rf"(?:{_any_of([*_UNITS, *_WRITTEN_OUT])})(?![\w²³])"
# These can't be anything else, so they're units without a number too: "How many cm?"
SURELY_A_UNIT = rf"(?:{_any_of([it for it in _UNITS if len(it) > 1 or it == '°'])})(?![\w²³])"


def lone_unit(short: str, *, one: bool) -> str:
    unit = _UNITS[short]
    return unit.one if one else unit.more


def quantity(written: str, short: str) -> str:
    """5 cm, 1.5 kg"""
    count = int(written) if written.isdecimal() else 0
    return f"{number(written)} {_UNITS[short].for_(count)}"


def part_of(whole: str | None, top: str, bottom: str, short: str) -> str:
    """1/2 kg, 3/4 hour, 2 1/2 km"""
    unit = _UNITS.get(short) or _WRITTEN_OUT[short]
    if whole:
        return f"{mixed(whole, top, bottom)} {unit.more}"
    if (top, bottom) == ("1", "2"):
        return f"half {with_a(unit.one)}"
    return f"{fraction(top, bottom)} of {with_a(unit.one)}"


_COINS = {
    "£": (_unit("pound"), _PENNY),
    "$": (_unit("dollar"), _unit("cent")),
    "€": (_unit("euro"), _unit("cent")),
    "RM": (_unit("ringgit", "ringgit"), _unit("sen", "sen")),
}
COIN = _any_of(list(_COINS))


def money(coin: str, written: str) -> str:
    """£2.50 is "two pounds fifty", and £3.05 is "three pounds and five pennies"."""
    large, small = _COINS[coin]
    whole, _, rest = written.replace(",", "").partition(".")
    if len(rest) not in {0, 2}:
        return f"{number(written)} {large.more}"
    many, few = int(whole), int(rest or 0)
    first = f"{number(whole)} {large.for_(many)}"
    if not few:
        return first
    last = f"{in_words(few)} {small.for_(few)}"
    if not many:
        return last
    return f"{first} {in_words(few)}" if few >= 10 else f"{first} and {last}"


def lone_coin(coin: str) -> str:
    """For "How many £?" """
    return _COINS[coin][0].more


def clock_time(hour: str, minute: str, half_of_day: str | None) -> str:
    """As a digital clock is read, never "half past two".

    A child may have to find those words for "2:30", and then the voice would give them away.
    """
    said = _hour(hour)
    if half_of_day:
        said = in_words(int(hour))
    elif minute == "00":
        return f"{said} o'clock" if _is_on_a_round_clock(hour) else f"{said} hundred"
    if minute != "00":
        said = f"{said} {'oh ' if minute < '10' else ''}{in_words(int(minute))}"
    return f"{said} {half_of_day.upper()} M" if half_of_day else said


def _is_on_a_round_clock(hour: str) -> bool:
    return not hour.startswith("0") and int(hour) <= 12


def _hour(hour: str) -> str:
    said = in_words(int(hour))
    return f"oh {said}" if hour.startswith("0") and int(hour) else said
