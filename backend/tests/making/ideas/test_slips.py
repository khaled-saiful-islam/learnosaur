"""The mistakes that children really make, for an idea that code writes (MAKE-3)."""

import re

import pytest

from app.making.ideas.good import why_not
from app.making.ideas.slips import USUAL, slips_for
from app.values import Subject
from tests.making.ideas.wishes import every_goal, wish

FRAME = "In a tea house, Pip is new. Practise this: {}. Build in {}. Start with the easiest ones."


def test_every_goal_has_three_that_fit_its_year() -> None:
    for subject, year, goal in every_goal():
        slips = slips_for(subject, goal.words)
        assert len(set(slips)) == len(slips) >= 3, goal
        for slip in slips:
            assert not re.search(r"[.?!]$", slip), slip
            text = FRAME.format(goal.words.replace(". ", "; "), slip)
            said = why_not(text, wish(subject=subject, year=year, goals=(goal,)), ())
            assert said is None, (goal, slip)


@pytest.mark.parametrize("subject", ["maths", "english"])
def test_nearly_every_goal_has_its_own(subject: Subject) -> None:
    """Not only the ones that fit anything"""
    slips = [slips_for(subject, goal.words) for _, _, goal in every_goal(subject)]
    assert sum(it == USUAL[subject] for it in slips) <= len(slips) * 0.03


@pytest.mark.parametrize(
    ("subject", "words", "has"),
    [
        ("maths", "Know the 1, 2, 5 and 10 times tables", "adding instead of multiplying"),
        ("maths", "Know that perimeter is the distance around a shape", "perimeter"),
        ("maths", "Tell the time to the hour and the half hour", "hand"),
        ("maths", "Find half of an amount, when the answer is a whole number", "doubling"),
        ("maths", "Count on and back in equal steps, also below zero", "minus sign"),
        ("maths", "Round two-digit numbers to the nearest 10", "rounding down"),
        ("english", "Put words in ABC order by their first two letters", "letter"),
        ("english", "Use the right past form of common irregular verbs, such as 'went'", "-ed"),
        ("english", "Tell facts from opinions in different texts", "opinion"),
    ],
)
def test_they_belong_to_the_goal(subject: Subject, words: str, has: str) -> None:
    assert any(has in it for it in slips_for(subject, words))
