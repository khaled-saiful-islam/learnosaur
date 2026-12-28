"""Large numbers with spaces, as some countries write them: "12 500"."""

import pytest

from app.voice.spaced import with_commas


@pytest.mark.parametrize(
    ("text", "becomes"),
    [
        ("12 500", "12,500"),
        ("2 400 ÷ 3", "2,400 ÷ 3"),
        ("What is 3 × 2 400?", "What is 3 × 2,400?"),
        ("7 008", "7,008"),
        ("245 300 people", "245,300 people"),
        ("1 249 500", "1,249,500"),
        ("125 500 000", "125,500,000"),
        ("£2 400.50", "£2,400.50"),
        ("2 400 m", "2,400 m"),
        ("2 400g", "2,400g"),
        ("2 400 g less than 3 kg", "2,400 g less than 3 kg"),
        ("Round 12 500 and 7 008.", "Round 12,500 and 7,008."),
    ],
)
def test_one_large_number(text: str, becomes: str) -> None:
    assert with_commas(text) == becomes


@pytest.mark.parametrize(
    "text",
    [
        "3 100 g bags",
        "5 200 ml cups",
        "3 100-page books",
        "How many are 5 100s?",
        "100 200 300",
        "1 2 400",
        "1 500/1000",
        "0.5 200",
        "12,500 300",
        "3 1/2",
        "12 50",
        "12 5000",
        "10 + 200",
    ],
)
def test_more_than_one_number(text: str) -> None:
    assert with_commas(text) == text
