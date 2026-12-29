"""Matching: which pairs may lie on the table together.

1/2 goes with 2/4, and with 5/10 as well. Both are right, but with both on the table a child could
be right and be told they're wrong. A writer can't keep such pairs apart, so we do it here.
"""

from collections import Counter
from collections.abc import Sequence

from app.games.content import FEWEST_ON_A_TABLE, Pair, Question
from app.making.answers import Fits


def in_the_way(one: Pair, other: Pair, fits: Fits) -> bool:
    """Whether a side of one also fits the other, or nobody knows."""
    if one.left == other.left or one.right == other.right:
        return True
    if one.left == other.right or one.right == other.left:
        # With "see" on both sides, a child joins those two.
        return True
    crossed = ((one.left, other.right), (other.left, one.right))
    return any(fits.get(it) is not False for it in crossed)


def lay(pairs: Sequence[Pair], fits: Fits) -> tuple[list[Pair], list[Pair]]:
    """The pairs with the number of their table, and those that fit nowhere."""
    tables: list[list[Pair]] = []

    def has_room(table: list[Pair], pair: Pair) -> bool:
        return not any(in_the_way(pair, it, fits) for it in table)

    for pair in pairs:
        table = next((it for it in tables if has_room(it, pair)), None)
        if table is None:
            tables.append([pair])
        else:
            table.append(pair)
    for few in tables:
        while len(few) < FEWEST_ON_A_TABLE:
            from_, moves = next(
                (
                    (it, pair)
                    for it in tables
                    for pair in reversed(it)
                    if len(it) > FEWEST_ON_A_TABLE and has_room(few, pair)
                ),
                (None, None),
            )
            if from_ is None or moves is None:
                break
            from_.remove(moves)
            few.append(moves)
    good = [it for it in tables if len(it) >= FEWEST_ON_A_TABLE]
    laid = [
        pair.model_copy(update={"table": number})
        for number, table in enumerate(good, 1)
        for pair in table
    ]
    return laid, [pair for it in tables if it not in good for pair in it]


def with_tables_after(have: Sequence[Question], new: Sequence[Question]) -> list[Question]:
    """New pairs never lie with older ones, because nobody has checked them against each other."""
    last = max((it.table for it in have if isinstance(it, Pair)), default=0)
    return [
        it.model_copy(update={"table": it.table + last}) if isinstance(it, Pair) else it
        for it in new
    ]


def fair_share(pairs: Sequence[Pair], most: int, fewest: int = 0) -> tuple[Pair, ...]:
    """No more than this. The fullest table gives one, or goes if it would have too few left.

    `fewest` is what each goal needs, so another table gives if this one can't.
    """
    kept = tuple(pairs)
    while len(kept) > most:
        gone = _what_goes(kept, fewest)
        kept = tuple(it for it in kept if it not in gone)
    return in_a_row(kept)


def _what_goes(pairs: Sequence[Pair], fewest: int) -> Sequence[Pair]:
    tables: dict[int, list[Pair]] = {}
    for it in pairs:
        tables.setdefault(it.table, []).append(it)
    goals = Counter(it.goal for it in pairs)

    def loss(gone: Sequence[Pair]) -> tuple[int, ...]:
        """What's worst comes first: goals with too few, then a whole table."""
        too_few = sum(
            min(count, max(0, fewest - goals[goal] + count))
            for goal, count in Counter(it.goal for it in gone).items()
        )
        return too_few, len(gone), -len(tables[gone[0].table]), -goals[gone[0].goal]

    can_go: list[Sequence[Pair]] = []
    for table in tables.values():
        has_enough = len(table) > FEWEST_ON_A_TABLE
        can_go += [[it] for it in reversed(table)] if has_enough else [table]
    return min(can_go, key=loss)


def in_a_row(pairs: Sequence[Pair]) -> tuple[Pair, ...]:
    """Tables 1, 2 and 3, also if one between them has gone. A game has no more than nine."""
    numbers = {table: n for n, table in enumerate(dict.fromkeys(it.table for it in pairs), 1)}
    return tuple(it.model_copy(update={"table": numbers[it.table]}) for it in pairs)
