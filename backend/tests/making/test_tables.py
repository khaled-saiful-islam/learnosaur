"""Matching: how many pairs go on how many tables."""

from collections import Counter

import pytest

from app.games.content import FEWEST_ON_A_TABLE, MOST_QUESTIONS, Pair
from app.making.tables import fair_share, lay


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


@pytest.mark.parametrize(
    ("sizes", "kept"),
    [
        ((9,), (9,)),
        ((17,), (12,)),
        ((9, 8), (6, 6)),
        ((9, 4), (8, 4)),
        ((5, 4, 4), (4, 4, 4)),
        ((4, 4, 4, 4), (4, 4, 4)),
    ],
)
def test_twelve_pairs_are_on_three_tables_at_most(
    sizes: tuple[int, ...], kept: tuple[int, ...]
) -> None:
    left = Counter(it.table for it in fair_share(on_tables(*sizes), MOST_QUESTIONS))
    assert sorted(left.values(), reverse=True) == list(kept)
    assert sorted(left) == [*range(1, len(kept) + 1)]


def test_a_table_that_stays_too_small_gives_back_what_it_took() -> None:
    """Pairs are only moved to a table that gets enough of them. Otherwise they'd be lost with it,
    and of twelve we can't lose any."""
    fine = [pair(n, f"{n} × 2", str(2 * n)) for n in range(6, 13)]
    ten = [pair(20 + n, f"{n} + {10 - n}", "10") for n in range(3)]
    laid, nowhere = lay([*fine, *ten], NOTHING_ELSE_FITS)
    tables = Counter(it.table for it in laid)
    # The first one has eight and lends three to the next. The last one needs three too.
    assert sorted(tables.values()) == [4, 5]
    assert [it.id for it in nowhere] == ["i22"]


class NothingElse(dict[tuple[str, str], bool | None]):
    """Somebody looked, and no other two of them go together."""

    def get(self, *_: object) -> bool:
        return False


NOTHING_ELSE_FITS = NothingElse()


def pair(number: int, left: str, right: str) -> Pair:
    return Pair(id=f"i{number}", left=left, right=right, why="Count.")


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
