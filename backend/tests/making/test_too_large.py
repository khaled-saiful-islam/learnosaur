"""In Years 1 to 3 the numbers only go so far (MAKE-5)."""

import pytest

from app.games.content import OrderItem, Pair, Question, QuickItem, SortItem, SpotItem
from app.making.check import _too_large
from app.making.drafts import Draft
from app.making.parts import Made
from app.making.too_large import goes_above
from tests.making.test_make import GOOD, FakeAi, a_quick, make, times

ADD = "Estimate, add and take away numbers"
TABLES = "Know the 1, 2, 5 and 10 times tables"
WHY = "Count on."


def quick(ask: str, *choices: str, goal: str | None = "A") -> QuickItem:
    """The first one is right."""
    return QuickItem(id="i1", ask=ask, choices=choices or ("1", "2"), answer=0, why=WHY, goal=goal)


@pytest.mark.parametrize(
    ("year", "fine", "too_large"),
    [
        (1, "20", "21"),
        (2, "100", "101"),
        (3, "1000", "1001"),
        (3, "1,000", "1,001"),
        (1, "twenty", "twenty-one"),
        (2, "one hundred", "one hundred and six"),
        # Nobody wrote 21, but a child has to think of it.
        (1, "12 + 8", "12 + 9"),
        (3, "500 + 500 = 1000", "500 + 501 = 900 + 101"),
    ],
)
def test_how_far_a_year_goes(year: int, fine: str, too_large: str) -> None:
    for text, limit in ((fine, None), (too_large, {1: 20, 2: 100, 3: 1000}[year])):
        for question in every_kind_with(text):
            assert goes_above(question, year, {"A": ADD}) == limit, question


def every_kind_with(text: str) -> list[Question]:
    """In each place where a child reads it"""
    spot = {"id": "i1", "ask": "Which is wrong?", "why": WHY, "goal": "A"}
    return [
        quick(text),
        quick("How many?", text, "3"),
        quick("How many?", "3", text),
        SortItem(id="i1", text=text, group="g1", why=WHY, goal="A"),
        Pair(id="i1", left=text, right="ten", why=WHY, goal="A"),
        Pair(id="i1", left="ten", right=text, why=WHY, goal="A"),
        OrderItem(id="i1", ask="Smallest first", cards=("2", "5", text), why=WHY, goal="A"),
        SpotItem(**spot, lines=("1 = 1", text), wrong=1, fix="2 = 2"),
        SpotItem(**spot, lines=("1 = 1", "2 = 3"), wrong=1, fix=text),
    ]


@pytest.mark.parametrize("year", [4, 5, 6])
def test_from_year_4_on_there_is_no_end(year: int) -> None:
    assert goes_above(quick("1000 × 1000", "1,000,000", "9"), year, {"A": ADD}) is None


def test_the_reason_may_go_further() -> None:
    question = quick("19 + 1", "20", "10").model_copy(update={"why": "It's less than 21."})
    assert goes_above(question, 1, {"A": ADD}) is None


@pytest.mark.parametrize(
    "text", ["2:30", "25/100", "0.25", "£2.50", "3 1/50", "Half past 4", "1st, 2nd, 3rd", "7,8,9"]
)
def test_what_is_not_a_whole_number(text: str) -> None:
    assert goes_above(quick(text), 1, {"A": ADD}) is None


@pytest.mark.parametrize(
    ("year", "goal", "ask"),
    [
        (3, "Estimate how much things hold in ml and litres", "2000 ml in litres"),
        (3, "Estimate and measure mass in grams and kilograms", "How many grams are 3 kg? 3000"),
        (2, "Compare seconds, minutes, hours, days, weeks, months and years", "120 seconds"),
        (1, "Tell the time to the hour and the half hour", "30 minutes past 4"),
        (3, "Add and take away amounts of money to work out change", "£20 is 2000p"),
        (2, "Read a calendar and use what it tells you", "Which day is 1 May 2026?"),
        (2, "Round numbers to the nearest 1000", "Round 1,400"),
    ],
)
def test_a_goal_that_needs_larger_ones(year: int, goal: str, ask: str) -> None:
    assert goes_above(quick(ask), year, {"A": goal}) is None
    assert goes_above(quick(ask), year, {"A": ADD}) is not None


def test_times_tables_are_not_about_time() -> None:
    assert goes_above(quick("12 × 10", "120", "100"), 2, {"A": TABLES}) == 100


@pytest.mark.parametrize("goal", ["Tell a shape, whichever way it's turned", "What's half?"])
def test_an_s_is_not_a_second(goal: str) -> None:
    assert goes_above(quick("Half of 48"), 1, {"A": goal}) == 20


def test_only_the_goal_of_the_question_counts() -> None:
    goals = {"A": ADD, "B": "Tell the time to five minutes"}
    assert goes_above(quick("60 + 60"), 2, goals) == 100
    assert goes_above(quick("60 + 60", goal="B"), 2, goals) is None
    # If nobody knows what it's for, it can be for each of them.
    assert goes_above(quick("60 + 60", goal=None), 2, goals) is None
    assert goes_above(quick("60 + 60", goal=None), 2, {"A": ADD}) == 100


async def test_the_maker_leaves_it_out_and_the_writer_hears_why() -> None:
    """In Maths. A real one: 806 + 195 = 1001 in Year 3."""
    big = [times(1, 1, ask=f"{n} + 501", right=str(n + 501), wrong=["1", "2"]) for n in (499, 500)]
    ai = FakeAi(a_quick([*big, *GOOD[:22]]), a_quick(GOOD[22:28]))
    result, _ = await make(ai)
    assert isinstance(result, Made)
    assert "501" in result.content.model_dump_json()
    assert "1001" not in result.content.model_dump_json()
    (said,) = ai.briefs[1]["mistakes"]
    assert said.endswith("it has a number above 1000, and children in Year 3 only work up to 1000")


async def test_elsewhere_a_large_number_is_no_sum() -> None:
    """In 1066 there was a battle, and code can't tell if that's too hard."""
    draft = Draft("quick", "T", (), (quick("When was it?", "1066", "1067"),), "humanities")
    assert _too_large(draft, {"year": 3, "goals": [{"code": "A", "words": ADD}]}) == []
