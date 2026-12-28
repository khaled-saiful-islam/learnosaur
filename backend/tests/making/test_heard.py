"""In Years 1 and 2 a child plays by listening, so the voice mustn't say the answer (GAME-7)."""

import pytest

from app.making.heard import instead_of_the_answer


@pytest.mark.parametrize(
    ("ask", "right", "say"),
    [
        ("Which word is 12?", "twelve", "Which word is this?"),
        ("Which word is 12?", "Twelve", "Which word is this?"),
        ("What is 21 in words?", "twenty one", "What is this in words?"),
        (
            "Write 4,567 in words.",
            "four thousand five hundred and sixty-seven",
            "Write this in words.",
        ),
        ("Which number is twelve?", "12", "Which number is this?"),
        ("Twelve is the same as?", "12", "this is the same as?"),
        ("Which is one half?", "1/2", "Which is this?"),
    ],
)
def test_the_answer_is_not_said(ask: str, right: str, say: str) -> None:
    assert instead_of_the_answer(ask, right) == say


@pytest.mark.parametrize(
    ("ask", "right"),
    [
        # It's on the screen in the same way, so the voice adds nothing.
        ("5 + 0", "5"),
        ("Which is even: 12 or 13?", "12"),
        ("Which word is 12?", "twenty"),
        ("How many tens are in 12?", "1"),
        ("Which one is less than 2?", "1"),
        ("12 \N{MINUS SIGN} 0", "twelve"),
        ("Is 12 between 10 and 13?", "twelve"),
        ("What is twelve and one?", "13"),
        ("What is ten take away zero?", "10"),
        ("What is ten plus nothing?", "10"),
        ("What is ten times one?", "10"),
        ("What is 10 plus nothing?", "ten"),
        ("What time is 2:30?", "half past two"),
        ("Which shape is round?", "circle"),
    ],
)
def test_what_can_be_said(ask: str, right: str) -> None:
    assert instead_of_the_answer(ask, right) is None
