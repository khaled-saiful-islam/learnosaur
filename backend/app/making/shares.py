"""A game practises every goal its parent picked, not only the easiest one (MAKE-12, CURR-10)."""

from collections import Counter
from collections.abc import Sequence
from math import ceil

from app.games.content import Question


def fewest_each(least: int, goals: int) -> int:
    """At least half of an equal share: with 3 goals and 18 questions, that's 3 for each.

    An equal share would throw away too many good questions. With one goal there's nothing to share.
    """
    return ceil(least / goals / 2) if goals > 1 else 0


def missing(questions: Sequence[Question], goals: Sequence[str], fewest: int) -> dict[str, int]:
    """How many each goal still needs, by its code. A goal that has enough isn't in it."""
    have = Counter(it.goal for it in questions)
    return {it: fewest - have[it] for it in goals if have[it] < fewest}


def at_most(questions: Sequence[Question], most: int) -> tuple[Question, ...]:
    """The goal with most questions gives its last one, until there aren't too many."""
    kept = list(questions)
    while len(kept) > most:
        have = Counter(it.goal for it in kept)
        fullest = max(have.values())
        del kept[max(n for n, it in enumerate(kept) if have[it.goal] == fullest)]
    return tuple(kept)
