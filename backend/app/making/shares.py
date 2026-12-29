"""A game practises every goal its parent picked, not only the easiest one (MAKE-12, CURR-10)."""

from collections import Counter
from collections.abc import Sequence
from math import ceil

from app.games.content import Question, SortItem


def fewest_each(least: int, goals: int) -> int:
    """At least half of an equal share: with 3 goals and 10 questions, that's 2 for each.

    An equal share would throw away too many good questions. With one goal there's nothing to share.
    """
    return ceil(least / goals / 2) if goals > 1 else 0


def missing(questions: Sequence[Question], goals: Sequence[str], fewest: int) -> dict[str, int]:
    """How many each goal still needs, by its code. A goal that has enough isn't in it."""
    have = Counter(it.goal for it in questions)
    return {it: fewest - have[it] for it in goals if have[it] < fewest}


def at_most(questions: Sequence[Question], most: int) -> tuple[Question, ...]:
    """The goal with most questions gives one, until there aren't too many.

    It's the last one, or the last of its fullest nest: writers often fill one nest after the other,
    so without its last eggs a game could lose a whole nest.
    """
    kept = list(questions)
    while len(kept) > most:
        have = Counter(it.goal for it in kept)
        eggs = Counter(_nest(it) for it in kept)
        gives = max(range(len(kept)), key=lambda n: (have[kept[n].goal], eggs[_nest(kept[n])], n))
        del kept[gives]
    return tuple(kept)


def _nest(question: Question) -> str | None:
    return question.group if isinstance(question, SortItem) else None
