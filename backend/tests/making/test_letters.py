"""A letter that stands for a number has to look like a letter (GAME-4)."""

import pytest

from app.games.content import QuickItem
from app.making.by_code import cannot_be_known
from app.making.drafts import Draft
from app.values import Subject


def why_unclear(ask: str, subject: Subject = "maths", *choices: str) -> str | None:
    question = QuickItem(id="i1", ask=ask, choices=choices or ("5", "6"), answer=0, why="Look.")
    return cannot_be_known(question, Draft("quick", "Letters", (), (question,), subject))


@pytest.mark.parametrize(
    "ask", ["If l = 18, what is l + 32?", "What is 7 + l if l is 5?", "O − 4 = 6. What is O?"]
)
def test_a_letter_that_looks_like_a_number(ask: str) -> None:
    """A real one: on the screen, l + 32 looks like 1 + 32."""
    assert why_unclear(ask) == "letter"


def test_also_in_an_answer() -> None:
    assert why_unclear("What is 4 more than a number?", "maths", "l + 4", "l − 4") == "letter"


@pytest.mark.parametrize(
    "ask",
    [
        "If n = 18, what is n + 32?",
        "3 l = ? ml",
        "1/2 l + 500 ml = ?",
        "? l = 2000 ml",
        "How many l = 3000 ml?",
        "Is it 5 o'clock?",
        "I + V = 6. What is V?",
    ],
)
def test_litres_and_other_letters_are_fine(ask: str) -> None:
    assert why_unclear(ask) is None


def test_elsewhere_a_letter_is_a_letter() -> None:
    assert why_unclear("j = 10, k = 11. What is l = ?", "computing") is None
