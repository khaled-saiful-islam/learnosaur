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
