"""Matching: how many pairs go on how many tables."""

from collections import Counter

import pytest

from app.games.content import FEWEST_ON_A_TABLE, Pair
from app.making.tables import fair_share


def on_tables(*sizes: int) -> list[Pair]:
    return [
        Pair(
            id=f"i{table}{n}",
            left=f"{table} × {n}",
            right=f"{table * n}",
            why="Count.",
            table=table,
        )
        for table, size in enumerate(sizes, 1)
        for n in range(1, size + 1)
    ]


@pytest.mark.parametrize(
    ("sizes", "kept"),
    [
        ((10,), (10,)),
        ((30,), (24,)),
        ((14, 14), (12, 12)),
        ((5, 5, 4, 4, 4, 4), (4, 4, 4, 4, 4, 4)),
        # Taking one from any of these would leave too few on it. So a whole table goes.
        ((4, 4, 4, 4, 4, 4, 4), (4, 4, 4, 4, 4, 4)),
        ((5, 5, 5, 5, 5), (5, 5, 5, 5, 4)),
        ((4, 4, 4, 4, 4, 4, 4, 4), (4, 4, 4, 4, 4, 4)),
    ],
)
def test_every_table_keeps_enough(sizes: tuple[int, ...], kept: tuple[int, ...]) -> None:
    left = Counter(it.table for it in fair_share(on_tables(*sizes), 24))
    assert sorted(left.values(), reverse=True) == list(kept)
    assert min(left.values()) >= FEWEST_ON_A_TABLE


def for_goals(*tables: str) -> list[Pair]:
    """Each table as the goals of its pairs, such as "AAAB"."""
    return [
        pair.model_copy(update={"goal": goal})
        for pair, goal in zip(on_tables(*map(len, tables)), "".join(tables), strict=True)
    ]


@pytest.mark.parametrize(
    ("tables", "kept"),
    [
        # The last ones of the fullest table are all that this goal has.
        (("AAAAAAAAAABBB", "AAAAAAAAAAAAA"), {"A": 21, "B": 3}),
        # The first table would go, but it has them.
        (("AABB", "AAAB", "AAAA", "AAAA", "AAAA", "AAAA", "AAAA"), {"A": 21, "B": 3}),
        # Here one of them has to give.
        (("AABB", "AABB", "AABB", "AABB", "AABB", "AABB", "AABB"), {"A": 12, "B": 12}),
    ],
)
def test_each_goal_keeps_its_share(tables: tuple[str, ...], kept: dict[str, int]) -> None:
    left = fair_share(for_goals(*tables), 24, 3)
    assert Counter(it.goal for it in left) == kept
    assert min(Counter(it.table for it in left).values()) >= FEWEST_ON_A_TABLE


def test_if_a_share_cannot_be_kept_the_smallest_part_goes() -> None:
    tables = ("ABCD", "ABCD", "ABCD", "AEFG", "EFGA", "EFGA", "AAAH")
    left = fair_share(for_goals(*tables), 24, 3)
    assert len(left) == 24
    # Only one goal is short of one, not three goals.
    assert Counter(it.goal for it in left)["H"] == 0
