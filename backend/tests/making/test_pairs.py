"""Pairs that a child can't join with only the screen in front of them (GAME-4)."""

from collections.abc import Sequence

import pytest

from app.games.content import Pair
from app.making.drafts import Draft
from app.making.pairs import Unclear, has_open_gap, named, unclear

TEN = [("1", "9"), ("2", "8"), ("3", "7"), ("4", "6")]
MINUS = [("10 − 1", "9"), ("10 − 2", "8"), ("10 − 3", "7"), ("10 − 4", "6")]
ROUND = [("125", "100"), ("281", "300"), ("350", "400"), ("449", "400")]


def draft(title: str, pairs: Sequence[tuple[str, str]]) -> Draft:
    made = (Pair(id="new", why="Because.", left=left, right=right) for left, right in pairs)
    return Draft("match", title, (), tuple(made))


@pytest.mark.parametrize(
    ("text", "is_open"),
    [
        ("4 + ?", True),
        ("? + 8", True),
        ("10 − ___", True),
        ("5 × □", True),
        ("2 + 3 + ?", True),
        ("4 + ? = 10", False),
        ("10 = 4 + ?", False),
        ("4 + 6", False),
        ("3 + 4 = ?", False),
        ("What is 3 + 4?", False),
        ("4 + ? makes 10", False),
        ("a day of the week?", False),
        ("?", False),
    ],
)
def test_a_gap_that_could_be_anything(text: str, is_open: bool) -> None:
    assert has_open_gap(text) is is_open


SQUARES = [("2", "4"), ("3", "9"), ("5", "25")]
CUBES = [("1", "1"), ("2", "8"), ("3", "27")]
ONE_MORE = [("1", "2"), ("2", "3"), ("5", "6")]


@pytest.mark.parametrize(
    ("title", "others", "pair", "why"),
    [
        # What QA found: four of these lay on the table with every number up to 10.
        ("Dino egg pairs", MINUS, ("4 + ?", "6"), "gap"),
        ("Pairs that make 10", TEN, ("4 + ?", "6"), "gap"),
        ("Dino egg pairs", MINUS, ("6", "4 + ?"), "gap"),
        ("Dino egg pairs", MINUS, ("4 + ? = 10", "6"), None),
        ("Dino egg pairs", MINUS, ("5", "5"), "same"),
        ("Dino egg pairs", MINUS, ("a cat", "a cat"), "same"),
        ("Dino egg pairs", MINUS, ("a cat", "A  Cat"), "same"),
        ("Small and big letters", [], ("a", "A"), None),
        ("Pairs that make 10", TEN, ("5", "5"), None),
        # Two numbers belong together only if the title says how.
        ("Pairs that make 10", TEN, ("0", "10"), None),
        ("Making Ten!", TEN, ("0", "10"), None),
        ("Dino egg pairs", TEN, ("0", "10"), "title"),
        ("Ways to 20", TEN, ("0", "10"), "title"),
        ("Round to 100", ROUND, ("151", "200"), None),
        ("Nearest hundred", ROUND, ("151", "200"), None),
        ("Rounding nests", ROUND, ("151", "200"), None),
        ("Two that belong", ROUND, ("151", "200"), "title"),
        ("Square Numbers", SQUARES, ("7", "49"), None),
        ("Cube Numbers", CUBES, ("4", "64"), None),
        ("One More", ONE_MORE, ("7", "8"), None),
        ("Add Four", ONE_MORE, ("7", "11"), None),
        ("Five times as many", ONE_MORE, ("7", "35"), None),
        # These have a number, or "more", and still don't say what to do.
        ("Two Friends", ONE_MORE, ("7", "8"), "title"),
        ("More Dino Eggs", ONE_MORE, ("7", "8"), "title"),
        ("Doubles", [("1", "2"), ("2", "4"), ("3", "6")], ("4", "8"), None),
        ("Dino eggs", [("1", "2"), ("2", "4"), ("3", "6")], ("4", "8"), "title"),
        # These are worth the same, so they speak for themselves.
        ("Dino eggs", MINUS, ("1/2", "0.5"), None),
        ("Dino eggs", MINUS, ("7", "seven"), None),
        ("Dino eggs", MINUS, ("300 cm", "3 m"), None),
        ("Dino eggs", MINUS, ("10 − 9", "1"), None),
        ("Dino eggs", MINUS, ("a square", "4 sides"), None),
    ],
)
def test_what_a_child_cannot_join(
    title: str, others: list[tuple[str, str]], pair: tuple[str, str], why: Unclear | None
) -> None:
    game = draft(title, [*others, pair])
    found = game.questions[-1]
    assert isinstance(found, Pair)
    assert unclear(found, game) == why


@pytest.mark.parametrize(
    ("title", "pairs", "becomes"),
    [
        ("Dino egg pairs", TEN, "Two that make 10"),
        ("", TEN, "Two that make 10"),
        ("Ways to 20", TEN, "Two that make 10"),
        ("Pairs that make 10", TEN, "Pairs that make 10"),
        ("Making Ten!", TEN, "Making Ten!"),
        ("Dino egg pairs", MINUS, "Dino egg pairs"),
        ("Dino egg pairs", ROUND, "Dino egg pairs"),
        (
            "Halves",
            [("0.5", "1.0"), ("1", "0.5"), ("0.9", "0.6"), ("1.1", "0.4")],
            "Two that make 1.5",
        ),
        ("Dinos", [("0.1", "0.2"), ("0.2", "0.1"), ("0.25", "0.05")], "Two that make 0.3"),
        ("Dinos", [("1/3", "1/3"), ("2/3", "0"), ("1/6", "1/2")], "Two that make 2/3"),
    ],
)
def test_the_title_says_what_two_numbers_make(
    title: str, pairs: list[tuple[str, str]], becomes: str
) -> None:
    assert named(draft(title, pairs)).title == becomes


def test_only_a_matching_game_gets_such_a_title() -> None:
    game = Draft("quick", "Dinos")
    assert named(game) == game
