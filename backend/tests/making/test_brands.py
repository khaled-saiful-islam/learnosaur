"""No game says what something is called in a shop (GAME-4)."""

import pytest

from app.making.brands import has_a_brand


@pytest.mark.parametrize(
    "text",
    [
        "You pull on a piece of Blu Tack. What happens to it?",  # A real one
        "You press the blu-tack flat.",
        "A Lego brick",
        "Roll the Play-Doh into a ball.",
        "She drinks a Coca-Cola.",
        "Search for it on Google.",
        "an iPad",
    ],
)
def test_a_brand(text: str) -> None:
    assert has_a_brand([text])


@pytest.mark.parametrize(
    "text", ["a ball of modelling clay", "an apple", "a shell on the beach", "Amazon rainforest"]
)
def test_no_brand(text: str) -> None:
    assert not has_a_brand([text])
