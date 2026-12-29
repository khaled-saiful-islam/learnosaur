"""Working out answers without any AI. The wrong ones were really written by one (GAME-4)."""

import pytest

from app.making.answers import (
    another_is_a_name_for_it,
    another_is_as_much,
    false_sums,
    fits,
    has_a_month_of_four_weeks,
    in_order,
    put_in_order,
    right_choices,
    sorted_right,
    spotted,
)


@pytest.mark.parametrize(
    ("ask", "choices", "right"),
    [
        ("What is 6 × 8?", ["48", "46", "54"], (0,)),
        ("6 × 8 = ?", ["46", "48", "54"], (1,)),
        ("Work out 2/5 + 1/10.", ["3/10", "3/15", "1/2"], (2,)),
        ("7/10 − 1/5 = ?", ["6/5", "3/5", "1/2"], (2,)),
        ("7 + □ = 10", ["4", "3", "17"], (1,)),
        ("What goes in the gap? __ × 6 = 42", ["6", "7", "8"], (1,)),
        ("Round 345 to the nearest 10", ["340", "350", "300"], (1,)),
        ("What is 3.47 rounded to the nearest tenth?", ["3.4", "3.5", "3"], (1,)),
        ("Does 50 go into 450 exactly?", ["Yes", "No"], (0,)),
        ("Is 1485 divisible by 5?", ["No", "Yes"], (1,)),
        ("Is 72 a multiple of 2?", ["Yes", "No"], (0,)),
        ("Which of these is a multiple of 100?", ["1000", "1050", "1500"], (0, 2)),
        ("Which number is NOT divisible by 5?", ["15", "22", "40"], (1,)),
        ("Which is not divisible by 2 and not by 5?", ["10", "9", "4"], (1,)),
        ("Which is not divisible by 2 or 5?", ["10", "9", "4"], (1,)),
        ("Which is divisible by 3 and not by 9 and not by 2?", ["18", "15", "6"], (1,)),
        ("Which is not divisible by both 2 and 5?", ["10", "20", "4"], (2,)),
        ("Which number can be divided by 10 exactly?", ["15", "22", "40"], (2,)),
        ("Which of these goes into 125 exactly?", ["50", "10", "25"], (2,)),
        ("Which number is odd?", ["12", "7", "9"], (1, 2)),
        ("Which is the biggest?", ["1/2", "3/4", "0.7"], (1,)),
        ("Which is bigger, 0.45 or 0.5?", ["0.45", "0.5"], (1,)),
        ("2 400 ÷ 3", ["80", "800"], (1,)),
        ("Which is bigger: 1/3 or 1/4?", ["1/3", "1/4", "1/2"], (0,)),
        ("Which number is smaller, 0.45 or 0.5?", ["0.5", "0.45"], (1,)),
        ("Which is longer, 90 minutes or 1 hour?", ["1 hour", "90 minutes"], (1,)),
        ("Which is more, 1/2 or 0.5?", ["1/2", "0.5"], ()),
        ("Which is heavier, a cat or 2 kg?", ["1 kg", "2 kg"], None),
        ("Which is longer, 90 minutes or 1 m?", ["1 m", "90 minutes"], None),
        ("Which fraction is smallest?", ["1/2", "1/3", "2/4"], (1,)),
        ("Which is the same as 1/2?", ["2/4", "50%", "0.2"], (0, 1)),
        ("Which is worth the same as 3/4?", ["75%", "34%", "3.4"], (0,)),
        ("What is half of 18?", ["8", "9", "36"], (1,)),
        ("How many minutes are in 2 hours?", ["120", "200", "60"], (0,)),
        # 10 weeks and 8 days is just as long: a question the AI really wrote.
        (
            "How many weeks and days in 78 days?",
            ["10 weeks 8 days", "11 weeks 1 day", "11 weeks 0 days"],
            (0, 1),
        ),
        (
            "How many hours and minutes are there in 150 minutes?",
            ["2 h 30 min", "1 h 50 min", "2 h 50 min"],
            (0,),
        ),
        # An estimate is fair only when one choice is clearly the nearest.
        ("Estimate the answer to 1/3 + 1/2.", ["0", "1/2", "1"], (2,)),
        ("Estimate 4/5 - 1/2", ["1/4", "1/2", "3/4"], (0,)),
        ("Estimate the answer to 1/5 + 1/8.", ["0", "1/2", "1"], ()),
        ("Estimate 1/2 + 1/3", ["2/5", "5/6", "1"], ()),
        ("Estimate 19 + 31", ["40", "50", "80"], (1,)),
        ("Estimate 9/10 − 2/5", ["1/2", "1", "0"], (0,)),
        ("Estimate 3/7 + 1/2", ["about 1/2", "about 1/4", "about 1"], (2,)),
        ("Does 25 go into 75 exactly?", ["Yes", "No", "Maybe"], (0,)),
    ],
)
def test_which_choices_are_right(ask: str, choices: list[str], right: tuple[int, ...]) -> None:
    assert right_choices(ask, choices) == right


@pytest.mark.parametrize(
    ("ask", "choices"),
    [
        ("Which animal is the tallest?", ["Dog", "Giraffe"]),
        ("Is 65 a multiple of 25?", ["Yes", "Only of 5", "No"]),
        ("Aina has 3 eggs and finds 4 more. How many now?", ["7", "8"]),
        ("What is 6 × 8?", ["forty-eggs", "48"]),
        ("How many sides has a square?", ["4", "5"]),
        # Code once said that 7 + 3 was right here: it had lost the "not".
        ("Which is not 10?", ["7 + 3", "6 + 5"]),
        ("Which isn't 3/4?", ["6/8", "4/5"]),
        # Not both, or neither? People don't agree.
        ("Which is not divisible by 2 and 5?", ["10", "9", "4"]),
        # Not a multiple of 15, and not 50 and a tenth.
        ("Which number is a multiple of 5 less than 20?", ["10", "30", "12"]),
        ("Which number is a factor of 6 more than 2?", ["3", "4", "8"]),
        ("What is 50 + 10%?", ["50.1", "55", "60"]),
        ("What is 10% more than 50?", ["50.1", "55", "60"]),
    ],
)
def test_a_question_only_a_reader_can_answer(ask: str, choices: list[str]) -> None:
    assert right_choices(ask, choices) is None


@pytest.mark.parametrize(
    ("choices", "also"),
    [
        (["1 hour 90 minutes", "2 hours 30 minutes"], True),
        (["£2.50", "250p"], True),
        (["2 h 50 min", "2 h 30 min"], False),
        # "Write 6/8 in its simplest form": the same amount, and still only one is right.
        (["6/8", "3/4"], False),
        (["a long time", "2 h 30 min"], False),
    ],
)
def test_another_choice_that_is_just_as_much(choices: list[str], also: bool) -> None:
    assert another_is_as_much(choices, 1) is also


@pytest.mark.parametrize(
    ("choices", "also"),
    [
        # The AI asked for the shape with 5 equal sides.
        (["pentagon", "regular pentagon", "hexagon"], True),
        (["A triangle", "an equilateral triangle"], True),
        (["regular pentagon", "pentagon"], False),
        (["hexagon", "regular pentagon"], False),
        # These two words say something else than the last one alone.
        (["prime", "not prime"], False),
        (["metre", "square metre"], False),
        (["centimetres", "cubic centimetres"], False),
        (["four", "negative four"], False),
        (["thousand", "ten thousand"], False),
        (["circle", "half circle"], False),
        (["three", "half past three"], False),
    ],
)
def test_the_same_thing_with_a_word_less(choices: list[str], also: bool) -> None:
    assert another_is_a_name_for_it(choices, 1) is also


ROUNDED = ["Rounds to 20", "Rounds to 30", "Rounds to 40"]
BY_2_5_10 = ["Divisible by 2", "Divisible by 5", "Divisible by 10", "Not divisible by 2, 5 or 10"]


@pytest.mark.parametrize(
    ("labels", "text", "place", "is_right"),
    [
        (ROUNDED, "25", 1, True),
        (ROUNDED, "25", 0, False),
        (ROUNDED, "55", 2, False),
        (["Rounds to 200", "Rounds to 300"], "249", 0, True),
        (["Odd", "Even"], "7", 0, True),
        (["Odd numbers", "Even numbers"], "8", 0, False),
        (["Multiple of 3", "Multiple of 4"], "9", 0, True),
        (["Multiple of 3", "Multiple of 4"], "12", 0, False),
        (["Prime", "Not prime"], "51", 0, False),
        (["Less than 1/2", "More than 1/2"], "2/3", 1, True),
        (["Less than 1/2", "More than 1/2"], "2/4", 1, False),
        (["Makes 10", "Makes 12"], "7 + 5", 1, True),
        (["Less than 10", "10 or more"], "14", 1, True),
        (["Divisible by 3 but not 9", "Divisible by 9"], "12", 0, True),
        (["Divisible by 3 but not by 9", "Divisible by 9"], "27", 0, False),
        (["Not divisible by 2 and not by 5", "Divisible by 2 or 5"], "10", 0, False),
        (["Not divisible by 2 and not by 5", "Divisible by 2 or 5"], "21", 0, True),
        (["Multiples of 3 only", "Multiples of 4 only", "Multiples of 3 and 4"], "24", 2, True),
        (["Multiples of 3 only", "Multiples of 4 only", "Multiples of both 3 and 4"], "8", 1, True),
        (["Multiples of 3", "Multiples of 4", "Neither"], "7", 2, None),
        (["Less than 10", "10 or more"], "10", 0, False),
        (["1/2", "1/4"], "2/4", 0, True),
        (["1/2", "1/4"], "2/8", 0, False),
        # A game the AI really made: 690 fits three of them, whatever the last name means.
        (BY_2_5_10, "690", 2, False),
        (BY_2_5_10, "755", 1, True),
        (BY_2_5_10, "937", 3, True),
        (BY_2_5_10, "937", 0, False),
        (["Divisible by 2", "Divisible by 5", "In between"], "690", 0, False),
        (["Divisible by 2", "Divisible by 5", "In between"], "15", 0, False),
        (["Divisible by 2", "Divisible by 5", "In between"], "15", 1, None),
        (["Multiple of 3 or 5", "Multiple of 7"], "10", 0, True),
        # The title says "Round to the nearest 10". The names alone don't.
        (["30", "40"], "32", 0, None),
        (["Flat shape", "Solid shape"], "Cube", 1, None),
        (["Rounds to 20", "Rounds to 35"], "33", 1, None),
    ],
)
def test_whether_it_is_in_the_right_nest(
    labels: list[str], text: str, place: int, is_right: bool | None
) -> None:
    assert sorted_right(labels, text, place) is is_right


@pytest.mark.parametrize(
    ("ask", "cards", "is_right"),
    [
        ("Smallest first", ["1/8", "1/5", "1/3"], True),
        ("Put these from largest to smallest", ["7/10", "7/8", "7/12"], False),
        ("Order these, largest first.", ["7/8", "7/10", "7/12"], True),
        ("Smallest first", ["1/2", "2/4", "3/4"], False),
        ("Shortest time first", ["50 seconds", "1 minute", "1 hour"], True),
        ("Coldest first", ["−4", "−7", "2"], False),
        ("Put the days in order", ["Monday", "Tuesday", "Wednesday"], None),
        # Days and months go round and round, so the question has to say where to start.
        ("Smallest first", ["January", "February", "March"], False),
        ("Biggest first", ["Monday", "Tuesday", "Wednesday"], False),
        ("Smallest first", ["jan", "feb", "mar"], False),
        ("Start with Fri", ["Fri", "Sat.", "Sun"], True),
        ("Start with Friday", ["Sat", "Fri", "Sun"], False),
        ("Smallest first", ["Mar", "7"], None),
        # Months do have a length.
        ("Shortest first", ["February", "April", "March"], None),
        ("Longest first", ["March", "April", "February"], None),
        ("Start with Friday", ["Friday", "Saturday", "Sunday", "Monday"], True),
        ("Start with november.", ["November", "January", "April"], True),
        ("Begin with July", ["July", "September", "August"], False),
        ("Start with Friday", ["Saturday", "Sunday", "Monday"], False),
        ("Start with Friday", ["Friday", "Sunday", "June"], None),
        ("Start with Friday and go back", ["Friday", "Thursday", "Wednesday"], None),
        ("Put these in order", ["1", "2", "3"], None),
        ("Put them in order, smallest first.", ["1", "2", "3"], True),
        ("From the smallest to the largest", ["1", "2", "3"], True),
        ("Start with the largest", ["3", "2", "1"], True),
        ("In ascending order", ["1", "2", "3"], True),
        # The last word isn't always the first card, and it isn't always about the cards themselves.
        ("Count up to the biggest", ["2", "4", "7"], None),
        ("End with the smallest", ["7", "4", "2"], None),
        ("Biggest bottom number first", ["1/4", "1/3", "1/2"], None),
        ("From small to biggest", ["2", "4", "7"], None),
        ("Not the smallest first", ["7", "4", "2"], None),
        ("Smallest last", ["7", "4", "2"], None),
        # A month has no fixed number of days, so next to weeks it's clearly longer or shorter.
        ("Longest time first", ["1 year", "40 weeks", "9 months"], False),
        ("Longest time first", ["9 months", "40 weeks"], False),
        ("Shortest time first", ["4 weeks", "1 month", "1 year"], False),
        ("Shortest time first", ["30 days", "1 month"], False),
        ("Longest time first", ["1 year", "365 days", "1 month"], False),
        ("Longest time first", ["1 year", "1 month", "1 week"], True),
        ("Shortest time first", ["2 weeks", "15 days", "1 month"], True),
        ("Longest time first", ["1 year", "30 weeks", "6 months"], True),
        ("Shortest time first", ["1 year", "1 month", "1 week"], False),
        ("Shortest time first", ["1 week", "1 m", "1 month"], None),
    ],
)
def test_whether_the_cards_are_in_order(ask: str, cards: list[str], is_right: bool | None) -> None:
    assert in_order(ask, cards) is is_right


@pytest.mark.parametrize(
    ("ask", "cards", "right"),
    [
        ("Largest first", ["2/5", "3/5", "4/5"], ["4/5", "3/5", "2/5"]),
        ("Smallest first", ["0.6", "90%", "1/5"], ["1/5", "0.6", "90%"]),
        ("Smallest first", ["1", "2", "3"], ["1", "2", "3"]),
        ("Smallest first", ["0.5", "1/2", "3/4"], None),
        ("Put the days in order", ["Tuesday", "Monday"], None),
        ("Count up to the biggest", ["2", "4", "7"], None),
        ("Biggest bottom number first", ["1/4", "1/3", "1/2"], None),
    ],
)
def test_putting_cards_in_order(ask: str, cards: list[str], right: list[str] | None) -> None:
    assert put_in_order(ask, cards) == right


@pytest.mark.parametrize(
    ("pairs", "own"),
    [
        ([("6 × 7", "42"), ("6 × 8", "48"), ("6 × 9", "56")], [True, True, False]),
        ([("1", "9"), ("2", "8"), ("3", "7"), ("4", "5")], [True, True, True, False]),
        ([("4", "2"), ("10", "5"), ("18", "9"), ("20", "10")], [True] * 4),
        ([("1 hour", "60 minutes"), ("2 hours", "120 minutes"), ("1 day", "24 hours")], [True] * 3),
        ([("half of 6", "3"), ("half of 8", "a square"), ("4", "4")], [True, None, True]),
        ([("Triangle", "3 sides"), ("Square", "4 sides")], [None, None]),
        ([("1", "5"), ("2", "9"), ("3", "4")], [None] * 3),
    ],
)
def test_whether_two_sides_belong_together(
    pairs: list[tuple[str, str]], own: list[bool | None]
) -> None:
    known = fits(pairs)
    assert [known[pair] for pair in pairs] == own


def test_it_also_knows_what_else_would_fit() -> None:
    # Both sevens go with the 3, so a child could be right and be told they're wrong.
    known = fits([("3", "7"), ("three", "seven"), ("1", "9"), ("2", "8")])
    assert known["3", "seven"] is True
    assert known["three", "7"] is True
    assert known["3", "9"] is False


def test_it_knows_what_goes_in_a_gap() -> None:
    known = fits([("6 + ? = 10", "4"), ("10 − 7", "3"), ("7", "10 = ? + 3"), ("a pair", "two")])
    assert known["6 + ? = 10", "4"] is True
    assert known["6 + ? = 10", "3"] is False
    assert known["7", "10 = ? + 3"] is True
    assert known["6 + ? = 10", "10 = ? + 3"] is None
    assert known["6 + ? = 10", "two"] is False
    assert known["a pair", "4"] is None


@pytest.mark.parametrize(
    ("left", "right", "do_they"),
    [
        ("Divisible by 5", "700", True),
        ("Divisible by 10", "15", False),
        ("700", "divisible by 5", True),
        ("A multiple of 3", "36", True),
        ("Factor of 12", "8", False),
        ("Goes into 20", "4", True),
        ("Can be divided by 4", "18", False),
        ("Even number", "7", False),
        ("Less than 1/2", "3/8", True),
        ("Longer than 1 m", "90 cm", False),
        ("Rounds to 340 to the nearest 10", "337", True),
        ("Rounds to 340 to the nearest 10", "346", False),
        ("Square number", "16", True),
        # The shapes: a square has 4 sides, and a cube has 6 faces.
        ("Square", "16", None),
        ("A cube", "6", None),
        ("Cubes", "27", None),
        ("Divisible by 5", "ends in 0", None),
        ("My favourite", "7", None),
    ],
)
def test_it_knows_what_a_name_says_about_a_number(
    left: str, right: str, do_they: bool | None
) -> None:
    assert fits([(left, right), ("a pair", "two")])[left, right] is do_they


@pytest.mark.parametrize(
    ("lines", "wrong", "fix", "is_right"),
    [
        (["3 × 4 = 12", "3 × 5 = 16"], 1, "3 × 5 = 15", True),
        (["3 × 4 = 12", "3 × 5 = 16"], 0, "3 × 4 = 11", False),
        (["3 × 4 = 12", "3 × 5 = 16"], 1, "3 × 5 = 17", False),
        (["3 × 4 = 13", "3 × 5 = 16"], 1, "3 × 5 = 15", False),
        (
            ["70 minutes = 1 hour 10 minutes", "110 minutes = 1 hour 40 minutes"],
            1,
            "110 minutes = 1 hour 50 minutes",
            True,
        ),
        (["A cube has 6 faces", "3 × 5 = 16"], 1, "3 × 5 = 15", None),
        (["A cube has 6 faces", "3 × 5 = 15"], 1, "3 × 5 = 16", False),
    ],
)
def test_whether_the_slip_is_the_only_one(
    lines: list[str], wrong: int, fix: str, is_right: bool | None
) -> None:
    assert spotted(lines, wrong, fix) is is_right


@pytest.mark.parametrize(
    ("why", "false"),
    [
        ("6 × 8 = 48, because 6 × 4 = 24 and double 24 is 48.", False),
        ("6 × 8 = 46, so it isn't 54.", True),
        ("Add the ones first: 7 + 5 = 13. Then the tens.", True),
        ("25 is halfway, so it rounds up.", False),
        ("1/2 = 2/4, and 2/4 + 1/4 = 3/4", False),
        ("Take 10 away: 30 − 10 = 20. Then 20 + 1 = 21!", False),
        ("17 ÷ 5 = 3 and 2 left over.", False),
        ("17 ÷ 5 = 3, with 2 left.", False),
        ("17 ÷ 5 = 3, remainder 2.", False),
        ("17 ÷ 5 = 3 remainder 2, so 4 boxes.", False),
        ("17 ÷ 5 = 3 r 2.", False),
        ("17 ÷ 5 = 3 with a remainder of 2.", False),
        ("17 ÷ 5 = 3 and 2/5.", False),
        ("17 ÷ 5 = 3 and 1 left over.", True),
        ("17 ÷ 5 = 2 and 7 left over.", True),
        ("17 ÷ 5 = 3 remainder 1.", True),
        ("17 ÷ 5 = 3 and then add 2.", True),
        ("17 ÷ 5 = 3 and 2 left over. 3 + 1 = 5.", True),
        ("17 ÷ 0 = 3 and 2 left over.", True),
        ("1/3 = 0.33 to two decimal places.", False),
        ("2 ÷ 3 = 0.67, to 2 decimal places.", False),
        ("2 ÷ 3 = 0.7 rounded to the nearest tenth.", False),
        ("2 ÷ 3 = 0.7 to start with.", True),
        ("1 ÷ 3 = 9 to one decimal place.", True),
        ("2 ÷ 3 = 0.66 to 2 decimal places.", True),
        ("2 ÷ 3 = 0.6, to the nearest tenth.", True),
        ("17 ÷ 5 = 3 to the nearest whole number.", False),
        ("17 ÷ 5 = 4 to the nearest whole number.", True),
    ],
)
def test_a_reason_with_a_wrong_sum(why: str, false: bool) -> None:
    assert false_sums(why) is false


@pytest.mark.parametrize(
    ("why", "false"),
    [
        # A real one, for Year 2
        ("A year has 12 months. A month has 4 weeks.", True),
        ("Each month has four weeks.", True),
        ("1 month = 4 weeks", True),
        ("One month is exactly 4 weeks.", True),
        ("A month has about 4 weeks.", False),
        ("A month has 4 weeks and a few days.", False),
        ("A month has at least 4 weeks.", False),
        ("Most months have more than 4 weeks.", False),
        ("In 1 month, 4 weeks go by.", False),
    ],
)
def test_a_month_is_more_than_four_weeks(why: str, false: bool) -> None:
    assert has_a_month_of_four_weeks(why) is false
