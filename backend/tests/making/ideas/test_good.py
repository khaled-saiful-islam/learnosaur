"""An idea is checked before a parent sees it (MAKE-3, SAFE-4)."""

from collections.abc import Sequence
from typing import Any

import pytest

from app.making.ideas.good import why_not
from app.making.parts import Goal
from tests.making.ideas.wishes import ROUND, SHARE, wish

GOOD = (
    "A baker packs rolls in trays for the school fair, and the helper Pip keeps miscounting. "
    "Practise the 4 and 8 times tables up to 10 × 8, as trays, rows and shares. "
    "Build in Pip's usual slips: adding instead of multiplying, and being one row short. "
    "Start with small trays, and end with two-step orders."
)


def problem(text: str, nicknames: Sequence[str] = (), **changes: Any) -> str | None:
    return why_not(text, wish(**changes), nicknames)


def test_what_the_owner_would_like() -> None:
    assert problem(GOOD) is None


@pytest.mark.parametrize(
    ("added", "says"),
    [
        (" Show a picture of each tray.", "picture"),
        (" Children hear a sound for each tray.", "sound"),
        (" Set a timer for each tray.", "timer"),
        (" Beat the clock.", "beat the clock"),
        (" Give points for each tray.", "points"),
        (" Colourful animations follow.", "animation"),
        (" Unlock a new level.", "unlock"),
        (" What is in each tray?", "?"),
        (" So 4 × 8 = 32.", "="),
        (" So 4 × 8 is 32.", "answer"),
        (" It's like Minecraft.", "minecraft"),
        (" Someone brings a gun.", "gun"),
        (" It's nearly Christmas.", "christmas"),
        (" See www.trays.com for more.", "link"),
        (" **Trays** come first.", "plain"),
        (" Trays come first 🍞.", "plain"),
        (" <b>Trays</b> come first.", "plain"),
    ],
)
def test_what_our_games_cant_do_or_shouldnt_have(added: str, says: str) -> None:
    # It takes the place of the last sentence, so there are never too many.
    text = GOOD.removesuffix(" Start with small trays, and end with two-step orders.") + added
    said = problem(text)
    assert said is not None
    assert says in said.lower()


@pytest.mark.parametrize(
    "story",
    [
        "A tailor sews buttons on coats, and Pip keeps miscounting.",
        "A gardener turns on the tap, and Pip fills the cans.",
        "An explorer looks at the decimal points on a scale, and Pip writes them down.",
        "A guide checks the compass points, and Pip writes down each step.",
        "A cook reads the screen with all orders, and Pip packs the bags.",
        "Two cooks have names that sound alike, and Pip mixes them up.",
        "A cook has a list that shows which answer is right, and Pip lost it.",
    ],
)
def test_everyday_words_that_promise_nothing(story: str) -> None:
    """Refusing them would cost another call, for nothing."""
    assert problem(f"{story} Practise{GOOD.split('Practise')[1]}") is None


def test_a_word_that_the_goal_has_itself_is_fine() -> None:
    letters = Goal("1Rw.01", "Know every letter and the sound each one makes", "Letters")
    text = (
        "In a tea house, Pip sorts the cups by letter. Practise the sound that each letter makes. "
        "Build in two slips: mixing up b and d, and skipping a letter. Start with three letters."
    )
    assert problem(text, subject="english", year=1, goals=(letters,)) is None
    assert problem(text, goals=(Goal("x", "Put letters in order", "Letters"),)) is not None
    asks = GOOD.replace("as trays, rows and shares", "as sharing (how many each?)")
    assert problem(asks, goals=(SHARE, wish().goals[0])) is None


@pytest.mark.parametrize(
    ("text", "says"),
    [
        ("", "short"),
        ("Practise the times tables. Go from easy to hard.", "short"),
        (GOOD.replace(". ", ", "), "sentences"),
        (GOOD.replace(" Practise", " It's busy. It's hot. Practise"), "sentences"),
        (GOOD.replace("small trays", "small trays, then larger ones, " * 12), "long"),
    ],
)
def test_the_right_length(text: str, says: str) -> None:
    said = problem(text)
    assert said is not None
    assert says in said


def test_it_has_to_be_about_every_goal() -> None:
    said = problem(GOOD, goals=(wish().goals[0], ROUND))
    assert said is not None
    assert ROUND.words in said
    both = GOOD.replace("as trays", "and round to the nearest 10, as trays")
    assert problem(both, goals=(wish().goals[0], ROUND)) is None


@pytest.mark.parametrize(
    ("year", "number", "is_fine"),
    [
        (1, "20", True),
        (1, "30", False),
        (2, "100", True),
        (2, "one thousand", False),
        (3, "1000", True),
        (3, "2,000", False),
        (4, "20,000", True),
    ],
)
def test_numbers_this_child_works_with(year: int, number: str, is_fine: bool) -> None:
    goal = Goal("x", "Put numbers in order", "Order")
    text = (
        f"In a tea house, Pip mixes up the bills. Practise putting numbers up to {number} in order."
        " Build in two slips: swapping two digits, and starting at the wrong end. Start small."
    )
    assert (problem(text, year=year, goals=(goal,)) is None) == is_fine
    larger = Goal("x", "Put numbers up to 100,000 in order", "Order")
    assert problem(text, year=year, goals=(larger,)) is None


@pytest.mark.parametrize("word", ["He", "She", "His tray", "For her, it", "Pip himself"])
def test_the_helper_is_no_he_or_she(word: str) -> None:
    """Every child can be the helper, and a name like Pip doesn't say."""
    said = problem(GOOD.replace("Build in Pip's usual slips:", f"{word} slips here:"))
    assert said is not None
    assert "by name" in said
    assert problem(GOOD.replace("Build in Pip's usual slips:", "Set these traps for them:")) is None


def test_a_goal_about_he_and_she_needs_those_words() -> None:
    goal = Goal("2Gg.09", "Use pronouns in place of names", "Grammar")
    text = (
        "A coach writes notes about both teams, and the helper Pip repeats every name. "
        "Practise using pronouns: he, she and they in place of the names. "
        "Set traps with he for a girl, and with they for one child. "
        "Start with one name, and end with two in a sentence."
    )
    assert problem(text, subject="english", goals=(goal,)) is None


def test_no_name_of_the_family_is_in_it() -> None:
    assert problem(GOOD, ["Aina"]) is None
    said = problem(GOOD, ["Pip"])
    # It's what AI hears, so it can't say which name (SAFE-4).
    assert said is not None
    assert "Pip" not in said
    assert "name" in said


def test_a_child_whose_name_is_a_word_of_the_goal() -> None:
    """It's our own word there, and says nothing about the family."""
    assert problem(GOOD, ["Times"]) is None
    assert problem(GOOD, ["Baker"]) is not None


def test_nothing_hidden_is_in_it() -> None:
    assert problem(GOOD.replace("trays, rows", "trays,\u200b rows")) is not None
    assert problem(GOOD.replace(" Practise", "\nPractise")) is not None
