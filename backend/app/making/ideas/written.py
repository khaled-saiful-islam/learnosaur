"""Writes an idea without AI, for when it's silent or has had enough questions (MAKE-3, D-33).

It says the same things as a good one from AI: a story, what to practise, which mistakes to set as
traps, and how it gets harder.
"""

import re
from collections.abc import Iterator, Sequence
from itertools import chain, zip_longest
from random import Random

from app.games.samples import Level
from app.making.ideas.slips import slips_for
from app.making.parts import IdeaWish
from app.making.prompt import MOST_LETTERS
from app.making.too_large import goes_up_to

_PRACTISE = ("Practise this", "What to practise", "Every job needs this")
_TRAPS = (
    "Hide these mistakes in it: {slips}.",
    "Set these traps: {slips}.",
    "Use the usual mistakes as wrong choices: {slips}.",
)
_TRAPS_OF_THE_HELPER = (
    *_TRAPS,
    "Build in {helper}'s usual slips: {slips}.",
    "{helper} falls for the same things each time: {slips}.",
)
_HARDER: dict[Level, tuple[str, ...]] = {
    "easy": (
        "Start with the very easiest, and go up in small steps.",
        "Keep to one small step each time, and mix everything at the end.",
        "Begin with what everyone knows, and save the trickier ones for last.",
        "Stay with easy ones for a while, then make them just a little harder.",
        "Start slowly, and let only the last few need a second look.",
    ),
    "medium": (
        "Start with easy ones, then mix them all, and end with the trickiest.",
        "Warm up with the usual ones, and end with some that look alike.",
        "Begin with one thing at a time, and mix everything from the middle on.",
        "Start simply, and let the mistakes get harder to spot.",
        "Go from the usual ones to those that children often get wrong.",
    ),
    "advanced": (
        "Warm up quickly, then ask for two steps at a time.",
        "Get tricky soon, with wrong choices that are nearly right.",
        "Skip the easiest ones, and end with the hardest of this year.",
        "Start where most children stop, and end with two steps at a time.",
        "Make them think twice each time, and most of all at the end.",
    ),
}
_ABOUT_NUMBERS = re.compile(r"\b(?:add|tak(?:e|ing) away|multipl|divid|numbers?\b|count)", re.I)
_NOT_WHOLE_NUMBERS = re.compile(r"fraction|hal(?:f|ves)\b|quarter|faces", re.I)
_MULTIPLYING = re.compile(r"multipl|divid", re.I)
_THAT_MANY_ONLY_TO_ADD = 1000
_SECOND_SENTENCE = re.compile(r"\. ([A-Z])")


def write_idea(wish: IdeaWish, rng: Random) -> str:
    """Another one each time, also for the same spark. It always fits in the parent's box."""
    return next(it for it in _shorter_and_shorter(wish, rng) if len(it) <= MOST_LETTERS)


def _shorter_and_shorter(wish: IdeaWish, rng: Random) -> Iterator[str]:
    """Three goals can have 360 letters. Their own words are the last thing to go."""
    setting, twist = wish.spark.setting, wish.spark.twist
    practise = _practise(wish, [it.words for it in wish.goals], rng)
    slips = _slips(wish, rng)
    harder = rng.choice(_HARDER[wish.level])
    of_the_helper = rng.choice(_TRAPS_OF_THE_HELPER).replace("{helper}", wish.spark.helper)
    traps = rng.choice(_TRAPS).format(slips=_as_a_list(slips[:2]))
    for few in (slips, slips[:2]):
        its = of_the_helper.format(slips=_as_a_list(few))
        yield " ".join((setting, twist, practise, its, harder))
    yield " ".join((setting, practise, traps, harder))
    one = f"Set this trap: {min(slips, key=len)}."
    harder = min(_HARDER[wish.level], key=len)
    yield " ".join((setting, practise, one, harder))
    # Never needed for our own lists. Another curriculum can have longer goals.
    topics = _practise(wish, list(dict.fromkeys(it.topic for it in wish.goals)), rng)
    yield " ".join((setting, topics, traps, harder))


def _practise(wish: IdeaWish, what: Sequence[str], rng: Random) -> str:
    goals = "; ".join(_SECOND_SENTENCE.sub(lambda it: f"; {it[1].lower()}", it) for it in what)
    return f"{rng.choice(_PRACTISE)}{_how_large(wish)}: {goals}."


def _how_large(wish: IdeaWish) -> str:
    """Only for goals about numbers that don't say so themselves"""
    most = goes_up_to(wish.year, (it.words for it in wish.goals))
    says_so = any(re.search(r"\d\d", it.words) for it in wish.goals)
    if wish.subject != "maths" or most is None or says_so:
        return ""
    fits = all(_is_about_numbers(it.words, most) for it in wish.goals)
    return f", with numbers up to {most}" if fits else ""


def _is_about_numbers(goal: str, most: int) -> bool:
    if _NOT_WHOLE_NUMBERS.search(goal):
        return False
    if most == _THAT_MANY_ONLY_TO_ADD and _MULTIPLYING.search(goal):
        return False  # Nobody in this year multiplies numbers of that size.
    return bool(_ABOUT_NUMBERS.search(goal))


def _slips(wish: IdeaWish, rng: Random) -> list[str]:
    """Two or three, and at least one for each goal"""
    each = [_shuffled(slips_for(wish.subject, it.words), rng) for it in wish.goals]
    in_turn = (it for it in chain.from_iterable(zip_longest(*each)) if it)
    return list(dict.fromkeys(in_turn))[: max(len(wish.goals), rng.choice((2, 3)))]


def _shuffled(slips: Sequence[str], rng: Random) -> list[str]:
    return rng.sample(slips, len(slips))


def _as_a_list(slips: Sequence[str]) -> str:
    """With a comma before "and": many slips have an "and" of their own."""
    *first, last = slips
    return f"{', '.join(first)}, and {last}" if first else last
