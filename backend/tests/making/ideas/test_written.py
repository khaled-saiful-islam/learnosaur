"""An idea that code writes, for when AI is silent (MAKE-3)."""

from typing import get_args
from uuid import uuid4

import pytest

from app.games.samples import Level
from app.making.ideas.good import why_not
from app.making.ideas.sparks import Sparks
from app.making.ideas.written import write_idea
from app.making.parts import Goal
from app.making.prompt import MOST_LETTERS, tidy
from tests.making.ideas.wishes import SPARK, TABLES, dice, every_goal, wish

LEVELS: tuple[Level, ...] = get_args(Level)
FAMILY = uuid4()


def test_it_has_all_that_a_good_idea_has() -> None:
    text = write_idea(wish(), dice(1))
    assert text.startswith(f"{SPARK.setting} {SPARK.twist} ")
    assert TABLES.words in text
    assert "adding instead of multiplying" in text or "one row short" in text
    assert why_not(text, wish(), ()) is None


def test_every_goal_at_every_level_would_pass_our_own_check() -> None:
    rng, sparks = dice(7), Sparks(dice(7))
    for number, (subject, year, goal) in enumerate(every_goal()):
        spark = sparks.next_for(FAMILY, ())
        asked = wish(
            subject=subject, year=year, level=LEVELS[number % 3], goals=(goal,), spark=spark
        )
        text = write_idea(asked, rng)
        assert tidy(text) == text
        assert why_not(text, asked, ()) is None, text


@pytest.mark.parametrize("subject", ["maths", "english", "science", "computing"])
def test_the_three_longest_goals_fit_with_their_own_words(subject: str) -> None:
    for year in range(1, 7):
        goals = [it for its, of, it in every_goal() if (its, of) == (subject, year)]
        longest = tuple(sorted(goals, key=lambda it: -len(it.words))[:3])
        for seed in range(20):
            asked = wish(subject=subject, year=year, goals=longest)
            text = write_idea(asked, dice(seed))
            assert len(text) <= MOST_LETTERS
            assert why_not(text, asked, ()) is None, text


def test_goals_that_are_too_long_for_it_are_named_by_their_topic() -> None:
    """Another curriculum could have them. Ours has none."""
    goals = tuple(Goal(f"x{n}", f"Count {'and count again ' * 15}", f"Topic {n}") for n in (1, 2))
    text = write_idea(wish(goals=goals), dice(1))
    assert "Topic 1; Topic 2." in text
    assert len(text) <= MOST_LETTERS


def test_each_time_another_one() -> None:
    sparks, rng = Sparks(dice(5)), dice(5)
    texts = {write_idea(wish(spark=sparks.next_for(FAMILY, ())), rng) for _ in range(200)}
    assert len(texts) == 200
    # The same story is told in other words too.
    assert len({write_idea(wish(), rng) for _ in range(50)}) > 10


def test_each_level_ends_in_another_way() -> None:
    """The last sentence says how it gets harder."""
    ends = {
        level: {write_idea(wish(level=level), dice(n)).split(". ")[-1] for n in range(60)}
        for level in LEVELS
    }
    assert all(len(it) >= 4 for it in ends.values())
    assert not ends["easy"] & ends["medium"]
    assert not ends["medium"] & ends["advanced"]


@pytest.mark.parametrize(("year", "most"), [(1, "20"), (2, "100"), (3, "1000")])
def test_it_says_how_large_the_numbers_are_if_the_goal_doesnt(year: int, most: str) -> None:
    [goal] = [it for _, of, it in every_goal("maths") if of == 1 and it.code == "1Ni.02"]
    text = write_idea(wish(year=year, goals=(goal,)), dice(2))
    assert f"numbers up to {most}" in text
    assert "numbers up to" not in write_idea(wish(year=4, goals=(goal,)), dice(2))


@pytest.mark.parametrize(
    ("year", "words"),
    [
        (1, "Recognise, describe and sort flat shapes by how many sides they have"),
        (1, "Find half of an amount, when the answer is a whole number"),
        (2, "Sort solid shapes by the number and shape of their faces"),
        (3, "Compare fractions that have the same bottom number"),
        # In Year 3 those are far smaller than the thousand that others go up to.
        (3, "Understand how multiplying and dividing are linked"),
    ],
)
def test_no_size_where_it_would_be_nonsense(year: int, words: str) -> None:
    goal = Goal("x", words, "Topic")
    assert "numbers up to" not in write_idea(wish(year=year, goals=(goal,)), dice(2))
