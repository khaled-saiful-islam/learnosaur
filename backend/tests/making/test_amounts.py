"""Reading numbers, sums and measures as a child sees them, exactly."""

from fractions import Fraction

import pytest

from app.making.amounts import read
from app.making.truths import truth


@pytest.mark.parametrize(
    ("text", "value"),
    [
        ("7", 7),
        ("1,250", 1250),
        ("10 000", 10000),
        ("−3", -3),
        ("-3", -3),
        ("2.50", Fraction(5, 2)),
        ("3/4", Fraction(3, 4)),
        ("1 1/4", Fraction(5, 4)),
        ("1 and 1/2", Fraction(3, 2)),
        ("1½", Fraction(3, 2)),
        ("25%", Fraction(1, 4)),
        ("seven", 7),
        ("forty-two", 42),
        ("three hundred and six", 306),
        ("a half", Fraction(1, 2)),
        ("three-quarters", Fraction(3, 4)),
        ("6 × 8", 48),
        ("6 x 8", 48),
        ("20 − 6 + 1", 15),
        ("2 + 3 × 4", 14),
        ("(2 + 3) × 4", 20),
        ("12 ÷ 5", Fraction(12, 5)),
        ("1/2 + 1/4", Fraction(3, 4)),
        ("3/4 of 20", 15),
        ("half of 18", 9),
        ("a quarter of 12", 3),
        ("double 6", 12),
        ("10 take away 4", 6),
        ("−4 + 7", 3),
        ("1 more than 3", 4),
        ("5 less than 12", 7),
        ("3 tens and 4 ones", 34),
        ("4 tenths", Fraction(2, 5)),
        ("5 − −2", 7),
        ("5²", 25),
        ("4³", 64),
    ],
)
def test_a_number_or_a_sum(text: str, value: int | Fraction) -> None:
    amount = read(text)
    assert amount is not None
    assert (amount.value, amount.kind) == (value, None)


@pytest.mark.parametrize(
    ("one", "other"),
    [
        ("1 hour", "60 minutes"),
        ("1 h 30 min", "90 minutes"),
        ("1 and 1/2 hours", "90 minutes"),
        ("1/4 of an hour", "15 minutes"),
        ("half an hour", "30 minutes"),
        ("2 weeks", "14 days"),
        ("3 m 20 cm", "320 cm"),
        ("1.5 km", "1500 m"),
        ("2 kg", "2000 g"),
        ("1/2 litre", "500 ml"),
        ("£1.50", "150p"),
        ("£2 + 50p", "£2.50"),
        ("3 × 5 cm", "15 cm"),
        ("60 seconds", "1 minute"),
    ],
)
def test_the_same_measure_in_other_units(one: str, other: str) -> None:
    first, second = read(one), read(other)
    assert first is not None
    assert first == second


@pytest.mark.parametrize(
    "text",
    [
        "",
        "a cat",
        "7 cats",
        "3 r 2",
        "5 +",
        "1/0",
        "4 ÷ 0",
        "3 cm × 2 cm",
        "2 kg + 3 m",
        "2:50",
        "7 8",
        "50 + 10%",
        "80 − 25%",
        "10% less than 50",
        "((((9³)³)³)³)",
    ],
)
def test_what_it_cannot_read_it_does_not_guess(text: str) -> None:
    assert read(text) is None


@pytest.mark.parametrize(
    ("line", "is_true"),
    [
        ("3 × 4 = 12", True),
        ("3 × 4 = 13", False),
        ("20 + 5 = 25 = 5 × 5", True),
        ("1/2 = 2/4", True),
        ("1/3 > 1/2", False),
        ("−4 < 2", True),
        ("4 minutes = 250 seconds", False),
        ("110 minutes = 1 hour 40 minutes", False),
        ("1 hour is 60 minutes.", True),
        ("30 minutes is 60 seconds", False),
        ("45 seconds is less than 1 minute", True),
        ("100 is more than 99", True),
        ("8 is 3 more than 5", True),
        ("12 can be divided by 5 exactly", False),
        ("7 does not go into 20", True),
        ("0.5 is the same as 50%", True),
        ("36 is a multiple of 6", True),
        ("36 is not a multiple of 6", False),
        ("7 is even", False),
        ("9 is a prime number", False),
        ("8 is a factor of 24", True),
        ("49 is a square number", True),
        ("465 is divisible by 5", True),
        ("50 goes into 140 exactly", False),
        ("25 rounds to 30 to the nearest 10", True),
        ("25 rounds to 20 to the nearest 10", False),
        ("3.7 rounded to the nearest whole number is 4", True),
        ("3.45 to the nearest tenth is 3.5", True),
        ("24 is a multiple of twenty-four", True),
        ("2 000 is a multiple of 1 000", True),
        ("50% + 25% = 75%", True),
        ("50% of 20 + 5 = 15", True),
        ("999983 is a prime number", True),
        ("1000000 is a cube number", True),
    ],
)
def test_whether_a_line_is_true(line: str, is_true: bool) -> None:
    assert truth(line) is is_true


@pytest.mark.parametrize(
    "line",
    [
        "Dogs have 4 legs",
        "5 cm = 5 kg",
        "25 rounds to 30",
        "3 × 4",
        "A square has 4 sides",
        "= 4",
        "?",
        "10 is a multiple of 5 less than 20",
        # Too large to try out, and no child needs it.
        "10000000000000061 is a prime number",
        "10000000000000061 is a composite number",
        "1030301 is a cube number",
    ],
)
def test_a_line_that_cannot_be_worked_out(line: str) -> None:
    assert truth(line) is None
