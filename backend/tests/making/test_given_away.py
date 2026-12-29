"""A child has to work out where an egg belongs. Nobody may read it off the egg (GAME-4)."""

import pytest

from app.games.content import Group, QuickItem, SortItem, SpotItem
from app.making.drafts import Draft
from app.making.given_away import given_away, nests_are_goals, says_its_answer


def eggs(**nests: list[str]) -> Draft:
    """Each nest by its name, with "_" for a space, and what's in it"""
    names = [it.replace("_", " ").strip() for it in nests]
    groups = tuple(Group(id=f"g{n}", label=name) for n, name in enumerate(names, 1))
    texts = [(f"g{n}", text) for n, its in enumerate(nests.values(), 1) for text in its]
    questions = [
        SortItem(id=f"i{n}", text=text, group=group, why="Look.")
        for n, (group, text) in enumerate(texts, 1)
    ]
    return Draft("sort", "T", groups, tuple(questions))


def texts(draft: Draft) -> list[str]:
    return [it.text for it in given_away(draft) if isinstance(it, SortItem)]


def test_the_first_number_says_which_table() -> None:
    """A game the AI really made. "4 × 9" goes to the 4, whoever can or can't multiply."""
    fours, eights = ["4 × 9", "4 × 3", "4 × 7"], ["8 × 7", "8 × 3", "8 × 5"]
    game = eggs(_4_times_table=fours, _8_times_table=eights)
    assert texts(game) == [*fours, *eights]


def test_an_egg_that_fits_both_names_gives_nothing_away() -> None:
    game = eggs(_4_times_table=["4 × 9", "4 × 8", "4 × 7"], _8_times_table=["8 × 9"])
    assert texts(game) == ["4 × 9", "4 × 7", "8 × 9"]


@pytest.mark.parametrize(
    "nests",
    [
        {"Multiples_of_3": ["3", "9", "15", "21"], "Multiples_of_4": ["4", "8", "16", "20"]},
        {"Rounds_to_10": ["10", "12", "14"], "Rounds_to_20": ["16", "19", "23"]},
        {"Up_by_2": ["2, 4, 6", "7, 9, 11"], "Up_by_5": ["11, 16, 21", "3, 8, 13"]},
    ],
)
def test_one_or_two_are_no_problem(nests: dict[str, list[str]]) -> None:
    """Most of them still have to be worked out."""
    assert texts(eggs(**nests)) == []


@pytest.mark.parametrize(
    "nests",
    [
        # What both names have says nothing.
        {"Less_than_50": ["50 − 1", "50 − 9"], "50_or_more": ["50 + 1", "50 + 9"]},
        # Nor do little words.
        {"Is_a_square": ["a big box"], "No_square": ["the sun"]},
        {"Even": ["2", "4"], "Odd": ["3", "5"]},
        {"Same_as_1/2": ["2/4", "4/8"], "Same_as_1/4": ["2/8", "3/12"]},
    ],
)
def test_what_says_nothing(nests: dict[str, list[str]]) -> None:
    assert texts(eggs(**nests)) == []


def test_a_word_gives_it_away_too() -> None:
    game = eggs(Quarter_past=["15 minutes past 2", "15 minutes past 5"], Quarter_to=["6:45"])
    assert texts(game) == ["15 minutes past 2", "15 minutes past 5"]


def slips(*questions: tuple[str, ...]) -> Draft:
    """The first line of each is the wrong one."""
    items = [
        SpotItem(id=f"i{n}", ask="Which one is wrong?", lines=lines, wrong=0, fix="x", why="Look.")
        for n, lines in enumerate(questions, 1)
    ]
    return Draft("spot", "T", (), tuple(items))


ODD_ONE_OUT = ("1:10 to 2:40 is 1 hour 20 mins", "2:20 to 4:00 is 100 mins", "5:05 to 6 is 55 mins")
ALL_ALIKE = ("3:50 to 4:10 is 60 mins", "2:45 to 3:15 is 30 mins", "4:20 to 5:05 is 45 mins")


def test_a_slip_that_looks_different() -> None:
    """A game the AI really made: only the slip was ever written in hours and minutes."""
    game = slips(ODD_ONE_OUT, ODD_ONE_OUT, ALL_ALIKE)
    assert given_away(game) == game.questions[:2]


@pytest.mark.parametrize(
    "questions",
    [
        pytest.param([ODD_ONE_OUT, ALL_ALIKE], id="only half of them"),
        pytest.param([("1/2 = 1", "0.5 = 1/2", "2 1/2 = 5/2")], id="numbers of any kind"),
        pytest.param([("7 is even", "3 cm = 30 mm", "6 is even")], id="all different"),
        pytest.param([("7 cm = 7 mm", "3 + 4 = 7")], id="two lines only"),
    ],
)
def test_a_slip_among_others_like_it(questions: list[tuple[str, ...]]) -> None:
    assert given_away(slips(*questions)) == ()


FRAGMENT = ("The childs' toy.", "The princess's crown shone.", "The lions' roar is scary.")
SENTENCES = ("The childs' toy is broken.", "The dog's bowl is full.", "The girls' bags are red.")
LONG = ("I has a very big red dog", "I have a dog", "We have two cats")


@pytest.mark.parametrize("odd", [FRAGMENT, LONG])
def test_a_slip_that_is_always_the_shortest_or_the_longest(odd: tuple[str, ...]) -> None:
    """A game the AI really made: the wrong one was never a whole sentence, the others always."""
    game = slips(odd, odd, odd, SENTENCES)
    assert given_away(game) == game.questions[:3]


def test_a_slip_that_is_the_shortest_now_and_then() -> None:
    assert given_away(slips(FRAGMENT, FRAGMENT, SENTENCES)) == ()
    assert given_away(slips(FRAGMENT, LONG, SENTENCES)) == ()
    as_long = ("The childs' toy.", "The cat's bed.", "The lions' roar is scary.")
    assert given_away(slips(as_long, as_long)) == ()


def quick(*questions: tuple[str, str, str]) -> Draft:
    """What's asked, the right answer and a wrong one"""
    items = [
        QuickItem(id=f"i{n}", ask=ask, choices=(right, wrong), answer=0, why="Look.")
        for n, (ask, right, wrong) in enumerate(questions, 1)
    ]
    return Draft("quick", "T", (), tuple(items))


WEEKS = ("How many weeks and 2 days in 30 days?", "4 weeks 2 days", "4 weeks 3 days")
FAIR = ("How many weeks and days in 30 days?", "4 weeks 2 days", "4 weeks 3 days")


def test_a_question_with_half_of_its_answer() -> None:
    """A game the AI really made: a child only looks for the same days."""
    game = quick(WEEKS, WEEKS, FAIR)
    assert given_away(game) == game.questions[:2]


@pytest.mark.parametrize(
    "questions",
    [
        pytest.param([WEEKS, FAIR], id="only half of them"),
        pytest.param([("What is the 7 worth in 57?", "7", "70")], id="a number by itself"),
        pytest.param([("How long is half of 8 cm?", "4 cm", "8 cm")], id="a wrong answer has it"),
        pytest.param([("Which is longer: 2 km or 9 m?", "2 km", "9 m")], id="all are in it"),
    ],
)
def test_a_question_that_gives_nothing_away(questions: list[tuple[str, str, str]]) -> None:
    assert given_away(quick(*questions)) == ()


def a_question(ask: str, *choices: str) -> QuickItem:
    """The first choice is right."""
    return QuickItem(id="i1", ask=ask, choices=choices, answer=0, why="Look.")


@pytest.mark.parametrize(
    ("ask", "choices"),
    [
        # Like one that QA found, with 3:00 as its answer
        (
            "The cat clock shows 3 o'clock. What time is it?",
            ("3 o'clock", "2 o'clock", "4 o'clock"),
        ),
        ("The clock says half past 4. What time is it?", ("Half past 4", "Half past 5")),
        ("The clock shows 3 o\u2019clock. What time is it?", ("3 o'clock", "2 o'clock")),
        ("How long is a 5 cm ribbon?", ("5 cm", "6 cm", "50 cm")),
        ("There are 7 eggs in a nest. How many are there?", ("7 eggs", "8 eggs")),
        ("Plants need water to grow. What do plants need?", ("water", "milk", "sand")),
    ],
)
def test_a_question_that_says_its_answer(ask: str, choices: tuple[str, ...]) -> None:
    assert says_its_answer(a_question(ask, *choices), "maths")
    assert says_its_answer(a_question(ask, *choices), "science")
    # There, finding it in what's written is the exercise.
    assert not says_its_answer(a_question(ask, *choices), "english")
    assert not says_its_answer(a_question(ask, *choices), "computing")


@pytest.mark.parametrize(
    ("ask", "choices"),
    [
        ("Which is larger, 5 or 7?", ("7", "5")),
        ("Which is longer: 2 km or 9 m?", ("2 km", "9 m")),
        ("Is the ball flat or solid?", ("solid", "flat")),
        ("What is half of 8?", ("4", "3", "8")),
        # These are in it, and still have to be worked out. All but the last are real ones.
        ("What is 100 − 10 × 9?", ("10", "810", "990")),
        ("What is the 7 worth in 57?", ("7", "70", "5")),
        ("5 × 1", ("5", "4", "6")),
        ("A triangle has angles 80° and 20°. What is the third angle?", ("80°", "100°")),
        ("8 cm is how much more than 4 cm?", ("4 cm", "3 cm", "12 cm")),
        ("What time is it 12 hours after 3 o'clock?", ("3 o'clock", "2 o'clock")),
        ("It's Monday. What day is it a week later?", ("Monday", "Tuesday")),
        ("Half of a rope is 4 m. How long is the other half?", ("4 m", "8 m", "2 m")),
        ("A square is turned round. What shape is it now?", ("A square", "A kite")),
        ("Is it true that a cube is solid?", ("True", "False")),
        ("What time comes one hour after 2 o'clock?", ("3 o'clock", "1 o'clock")),
    ],
)
def test_a_question_that_does_not(ask: str, choices: tuple[str, ...]) -> None:
    assert not says_its_answer(a_question(ask, *choices), "maths")


def test_other_games_have_no_nests() -> None:
    assert given_away(Draft("quick", "T")) == ()


@pytest.mark.parametrize(
    ("goals", "is_so"),
    [
        # QA got this one: doubles, tens and ones, and o'clock. "2", "12" and "5:00" show where they
        # go, and nobody doubles anything.
        ({"Doubles": "aa", "Tens and ones": "bb", "O'clock": "cc"}, True),
        ({"Doubles": "aa", "Halves": "aa", "O'clock": "cc"}, True),
        ({"Even": "ab", "Odd": "ba"}, False),
        ({"Even": "ab", "Odd": "bb"}, False),
        ({"Even": "aa", "Odd": "aa"}, False),
    ],
)
def test_nests_that_are_only_the_goals(goals: dict[str, str], is_so: bool) -> None:
    game = eggs(
        **{name: [f"{name[0]} {n}" for n in range(len(its))] for name, its in goals.items()}
    )
    each = [goal for its in goals.values() for goal in its]
    questions = (
        it.model_copy(update={"goal": goal}) for it, goal in zip(game.questions, each, strict=True)
    )
    assert nests_are_goals(game.only(questions)) is is_so


@pytest.mark.parametrize(
    ("nests", "is_so"),
    [
        # The real one. Its eggs look like their nest.
        (
            {
                "Double 1, 2, 3, 4 or 5": ["2", "4", "6", "8"],
                "Tens and ones": ["12", "15", "18", "11"],
                "O'clock": ["2:00", "5:00", "8:00"],
            },
            True,
        ),
        # For these a child has to know something, though each nest has its own goal.
        ({"Flat": ["circle", "square", "oval"], "Solid": ["cube", "cone", "ball"]}, False),
        ({"Square": ["4", "9", "16", "25"], "Prime": ["3", "7", "13", "19"]}, False),
        # What's still missing in a later round
        ({"Doubles": ["8"], "O'clock": ["5:00"]}, False),
    ],
)
def test_nests_with_a_goal_each_are_fine_if_the_eggs_look_alike(
    nests: dict[str, list[str]], is_so: bool
) -> None:
    game = eggs(**nests)
    goals = [name for name, its in nests.items() for _ in its]
    questions = (
        it.model_copy(update={"goal": goal}) for it, goal in zip(game.questions, goals, strict=True)
    )
    assert nests_are_goals(game.only(questions)) is is_so


def test_only_nests_can_be_goals() -> None:
    assert nests_are_goals(Draft("quick", "T")) is False
