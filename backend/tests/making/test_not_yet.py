"""What a game may not ask, because children learn it a year later (MAKE-5)."""

from pathlib import Path
from typing import get_args

import pytest
from httpx import AsyncClient

from app.db import SessionFactory
from app.making.not_yet import MOST, not_yet, too_late
from app.making.parts import Failed, Goal, Made, Refused, Understood, Wish
from app.syllabus.load import DATA, read_folder
from app.syllabus.service import learnt_a_year_later
from app.values import Subject
from tests.making import stand_in as actor
from tests.making.builds import Now, UseParts, made_game
from tests.syllabus.dinosaur import load_files, objective, small

HALF = Goal("1F.1", "Find half of an amount", "Fractions")
QUARTER = Goal("2F.1", "Find a quarter of an amount", "Fractions")
EQUAL = Goal("2F.2", "Know that 1/2 equals 2/4", "Fractions")
CLOCK = Goal("2T.1", "Tell the time to five minutes", "Time")


def test_only_the_topics_of_the_game() -> None:
    assert not_yet([HALF], [HALF], [[EQUAL, CLOCK, QUARTER]]) == (QUARTER.words, EQUAL.words)


def test_after_the_last_year_there_is_nothing() -> None:
    assert not_yet([HALF], [HALF], []) == ()
    assert not_yet([HALF], [HALF], [[], []]) == ()


@pytest.mark.parametrize(
    ("this", "later"),
    [
        ("Add numbers with three digits", "Add numbers with three digits"),
        # It was in the real list, and a game about adding would have heard that adding is too hard.
        ("Add numbers with three digits, with carrying", "Add numbers with three digits"),
        ("Add fractions, up to one whole", "Add a fraction"),
    ],
)
def test_what_says_nothing_new_is_left_out(this: str, later: str) -> None:
    now = [HALF, Goal("1N.1", this, "Adding")]
    assert not_yet(now, now, [[Goal("2N.1", later, "Adding"), QUARTER]]) == (QUARTER.words,)


def test_a_new_number_is_something_new() -> None:
    now = Goal("1N.1", "Know the 2 and 10 times tables", "Tables")
    later = Goal("2N.1", "Know the 2, 3 and 10 times tables", "Tables")
    assert not_yet([now], [now], [[later]]) == (later.words,)


def test_of_many_the_nearest_ones_and_each_goal_has_its_own() -> None:
    clock = Goal("1T.1", "Tell the time to the hour", "Time")
    far = [Goal(f"2F.{n}", f"Something else {n}", "Fractions") for n in range(10, 30)]
    times = [Goal(f"2T.{n}", f"Tell the time in place {n}", "Time") for n in range(10, 30)]
    found = not_yet([HALF, clock], [HALF, clock], [[*far, QUARTER, *times]])
    assert len(found) == MOST
    assert found[:2] == (QUARTER.words, times[0].words)
    assert sum(it.startswith("Tell the time") for it in found) == MOST / 2


@pytest.mark.parametrize("subject", get_args(Subject))
def test_our_own_lists(subject: Subject) -> None:
    """Each goal that has a later one in its topic hears of it, and never of itself."""
    for file in read_folder(DATA).values():
        if file.subject != subject:
            continue
        every = [(it, Goal(it.code, it.words, topic)) for _, topic, it in file.objectives()]
        for year in range(1, 7):
            this = [goal for it, goal in every if year in it.years]
            later = [
                [goal for it, goal in every if min(it.years) == year + more] for more in (1, 2)
            ]
            for goal in this:
                found = not_yet([goal], this, later)
                assert len(found) <= MOST
                assert not {*found} & {it.words for it in this}
                assert year < 6 or not found


def test_the_year_after_that_fills_what_is_left() -> None:
    """A real one: a Year 2 game asked if 100 minutes is more than an hour. That's for Year 4."""
    order = Goal("2T.1", "Compare minutes and hours", "Time")
    exact = Goal("3T.1", "Tell the exact time", "Time")
    change = Goal("4T.1", "Change hours into minutes", "Time")
    assert not_yet([order], [order], [[exact], [change]]) == (exact.words, change.words)
    # What comes next year is never pushed out.
    many = [Goal(f"3T.{n}", f"Time number {n} exactly", "Time") for n in range(MOST)]
    assert not_yet([order], [order], [many, [change]]) == tuple(it.words for it in many)


NOW = objective("1A.1", [1], "Stomp with one foot")
BOTH = objective("1A.2", [1, 2], "Stomp in a circle")
NEXT = objective("2A.1", [2], "Stomp with two feet at once")
TOGETHER = objective("2A.2", [2], "Stomp around the garden", "together")
LATER = objective("3A.1", [3], "Stomp backwards")
BEFORE = objective("1A.3", [1, 3], "Stomp quietly")


@pytest.mark.parametrize(
    ("year", "codes"), [(1, ["2A.1", "2A.2"]), (2, ["3A.1"]), (3, []), (6, [])]
)
async def test_what_is_learnt_a_year_later(tmp_path: Path, year: int, codes: list[str]) -> None:
    """Also what families do together, and nothing that was learnt before."""
    await load_files(tmp_path, feet=small(NOW, BOTH, NEXT, TOGETHER, LATER, BEFORE))
    async with SessionFactory() as db:
        assert [it.code for it in await learnt_a_year_later(db, "maths", year)] == codes
        assert await learnt_a_year_later(db, "english", year) == []


@pytest.mark.parametrize("picked", [["1A.1"], []])
async def test_the_app_tells_the_maker(
    parent_client: AsyncClient, stand_in: UseParts, tmp_path: Path, picked: list[str]
) -> None:
    """Whether the parent picked the goal, or only typed."""
    await load_files(tmp_path, feet=small(NOW, BOTH, NEXT, TOGETHER, LATER, BEFORE))
    wishes: list[Wish] = []

    async def read(wish: Wish, offered: tuple[Goal, ...]) -> Understood:
        return Understood(goals=offered[:1])

    async def make(wish: Wish, now: Now) -> Made | Refused | Failed:
        wishes.append(wish)
        return await actor.make(wish, now)

    stand_in(read=read, make=make)
    await made_game(parent_client, goals=picked, prompt="Stomping")
    (wish,) = wishes
    assert [it.code for it in wish.goals] == ["1A.1"]
    assert wish.not_yet == (NEXT["words"], TOGETHER["words"], LATER["words"])
    assert wish.found_by_us is not bool(picked)


ORDER = Goal("2C.1", "Say what comes out of some steps", "Steps")
IF = Goal("5C.1", "Make a choice with IF, THEN and ELSE", "Choices")


def test_a_word_in_capitals_is_heard_of_however_late_it_comes() -> None:
    """A real one: a Year 2 game had "IF 7 is bigger than 5 THEN say yes". That's for Year 5."""
    near = [Goal(f"3C.{n}", f"Steps number {n} in a row", "Steps") for n in range(20)]
    again = Goal("6C.1", "Use IF once more", "Choices")
    found = not_yet([ORDER], [ORDER], [near, [], [IF], [again]], with_capitals=True)
    assert len(found) == MOST + 1
    assert found[-1] == IF.words
    # In Year 5 it's nothing new.
    assert not_yet([ORDER], [ORDER, IF], [[again]], with_capitals=True) == ()
    # Maths and English have such words too, but there they say nothing about how hard it is.
    assert len(not_yet([ORDER], [ORDER], [near, [], [IF], [again]])) == MOST


def test_a_question_with_such_a_word_is_too_hard() -> None:
    later = {"goals": [{"words": ORDER.words}], "not_yet": [IF.words]}
    assert too_late(["IF 7 is bigger than 5 THEN say yes. What comes out?"], later) == "IF"
    assert too_late(["What if 7 is bigger, then?"], later) is None
    assert too_late(["IF it rains, stop"], {"goals": [{"words": IF.words}]}) is None
