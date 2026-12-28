"""How it's going with one goal (CURR-11). The newest play comes first."""

import pytest

from app.progress.states import Play, State, state_of, that_count


def plays(written: str) -> list[Play]:
    return [Play(*map(int, it.split("/"))) for it in written.split(", ")]


@pytest.mark.parametrize(
    ("written", "state"),
    [
        ("5/5, 3/5", "doing_well"),
        ("4/5, 3/5", "practising"),
        ("18/18, 15/18", "doing_well"),
        # Two plays, and 10 answers: neither is enough by itself.
        ("10/10", "practising"),
        ("2/2, 2/2", "practising"),
        ("2/2, 2/2, 2/2, 2/2, 2/2", "doing_well"),
        # A bad play brings it back, however well it went before.
        ("2/8, 5/5, 5/5", "practising"),
        # And two good ones make up for what's further back.
        ("5/5, 5/5, 0/20, 0/20", "doing_well"),
        # A whole play counts, also where it goes past 10 answers.
        ("4/4, 4/4, 0/9", "practising"),
        ("0/1", "practising"),
        ("79/100, 80/100", "practising"),
        ("80/100, 80/100", "doing_well"),
    ],
)
def test_the_state_of_a_goal(written: str, state: State) -> None:
    assert state_of(plays(written)) == state


@pytest.mark.parametrize(
    ("written", "count"),
    [("5/5, 3/5, 5/5", 2), ("18/18, 1/1, 5/5", 2), ("4/4, 4/4, 0/9, 9/9", 3), ("1/1, 1/1", 2)],
)
def test_no_more_plays_than_it_takes(written: str, count: int) -> None:
    assert that_count(plays(written)) == plays(written)[:count]


def test_ten_plays_are_always_enough_to_read() -> None:
    """Each has at least one answer for its goal."""
    assert len(that_count([Play(1, 1)] * 50)) == 10
