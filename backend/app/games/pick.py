"""Which questions of a game one round asks (GAME-6, D-32).

A new game has 12 questions at most, and a round asks them all. An older one has up to 24. A round
asks 12 of those: other ones each time, but always the same ones for the same round.
"""

from collections import Counter
from collections.abc import Sequence
from hashlib import sha256
from itertools import combinations
from uuid import UUID

from app.games.content import (
    FEWEST_ON_A_TABLE,
    MOST_QUESTIONS,
    GameContent,
    MatchContent,
    Pair,
    Question,
    SortItem,
    in_a_row,
    questions,
    with_questions,
)


def asked_in(content: GameContent, round_id: UUID) -> GameContent:
    """The game with only the questions of this round, in the order they have in the game.

    Every goal is in it, every nest has an egg, and every table at least four pairs.
    """
    everything = questions(content)
    if len(everything) <= MOST_QUESTIONS:
        return content
    if isinstance(content, MatchContent):
        pairs = _on_some_tables(content.pairs, round_id)
        return with_questions(content, in_a_row(_pick(pairs, round_id)))
    return with_questions(content, _pick(everything, round_id))


def _pick[Q: Question](everything: Sequence[Q], round_id: UUID) -> Sequence[Q]:
    """What a place or a goal can't do without comes first, and then it's the round's luck."""
    needs = _needs(everything)
    picked: list[Q] = []
    # By luck, but the same luck each time this round is asked for
    waiting = sorted(everything, key=lambda it: _luck(round_id, it.id))
    while len(picked) < MOST_QUESTIONS and waiting:
        there = Counter(_place(it) for it in picked)
        goals = {None, *(it.goal for it in picked)}
        best = min(
            waiting,
            key=lambda it: (
                there[_place(it)] >= needs,
                it.goal in goals,
                # Not eleven eggs for one nest and one for the other
                there[_place(it)],
            ),
        )
        waiting.remove(best)
        picked.append(best)
    return [it for it in everything if it in picked]


def _place(question: Question) -> str | int | None:
    """The nest of an egg, or the table of a pair. Other questions stand by themselves."""
    match question:
        case SortItem():
            return question.group
        case Pair():
            return question.table
        case _:
            return None


def _needs(everything: Sequence[Question]) -> int:
    """How many each place has to have"""
    if len({_place(it) for it in everything}) < 2:
        return 0
    return FEWEST_ON_A_TABLE if isinstance(everything[0], Pair) else 1


def _on_some_tables(pairs: Sequence[Pair], round_id: UUID) -> Sequence[Pair]:
    """The pairs of as many tables as fit in a round, and of tables that have every goal."""
    tables = sorted({it.table for it in pairs})
    fit = min(len(tables), MOST_QUESTIONS // FEWEST_ON_A_TABLE)

    def loss(some: tuple[int, ...]) -> tuple[int, bytes]:
        goals = {it.goal for it in pairs if it.goal and it.table in some}
        return -len(goals), _luck(round_id, f"tables {some}")

    best = min(combinations(tables, fit), key=loss)
    return [it for it in pairs if it.table in best]


def _luck(round_id: UUID, what: str) -> bytes:
    """Stays the same in every version of Python, and hardly changes when a question is deleted."""
    return sha256(f"{round_id} {what}".encode()).digest()
