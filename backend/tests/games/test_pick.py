"""A round asks at most 12 questions (GAME-6, D-32). An older game has more, so the server picks."""

from collections import Counter
from collections.abc import Sequence
from typing import Any
from uuid import UUID

import pytest

from app.games.content import (
    MOST_QUESTIONS,
    GameContent,
    MatchContent,
    SortContent,
    questions,
    read_content,
)
from app.games.pick import asked_in
from app.games.samples import SAMPLES, Sample
from tests.games.test_content import match, quick, sort

ROUNDS = [UUID(int=number) for number in range(1, 200)]


def ids(content: GameContent) -> list[str]:
    return [it.id for it in questions(content)]


def with_goals(raw: dict[str, Any], goals: Sequence[str | None]) -> GameContent:
    """The first question is for the first of these goals, and so on."""
    key = "pairs" if raw["type"] == "match" else "items"
    items = [
        it | ({"goal": goal} if goal else {}) for it, goal in zip(raw[key], goals, strict=True)
    ]
    return read_content(raw | {key: items})


def on_tables(*sizes: int, goals: str = "") -> MatchContent:
    """So many pairs on each table, and the goal of each pair in turn"""
    raw = match(sum(sizes))
    tables = [number for number, size in enumerate(sizes, 1) for _ in range(size)]
    pairs = [it | {"table": table} for it, table in zip(raw["pairs"], tables, strict=True)]
    content = with_goals(raw | {"pairs": pairs}, list(goals) or [None] * len(pairs))
    assert isinstance(content, MatchContent)
    return content


@pytest.mark.parametrize("sample", SAMPLES, ids=lambda it: it.title)
def test_a_round_of_every_sample_is_a_whole_game(sample: Sample) -> None:
    everything = questions(sample.content)
    goals = {it.goal for it in everything if it.goal}
    for round_id in ROUNDS:
        asked = asked_in(sample.content, round_id)
        found = questions(asked)
        assert len(found) == min(MOST_QUESTIONS, len(everything))
        # Each as it is, and in the game's own order: from easy to hard, if it has one.
        assert list(found) == [it for it in everything if it in found]
        assert {it.goal for it in found if it.goal} == goals
        # It still fits its shape: no empty nest, and enough on each table.
        assert read_content(asked.model_dump(mode="json")) == asked


def test_the_same_round_always_asks_the_same_questions() -> None:
    [game] = [it.content for it in SAMPLES if it.title == "Meadow sprint"]
    for round_id in ROUNDS:
        assert asked_in(game, round_id) == asked_in(game, UUID(str(round_id)))


@pytest.mark.parametrize(
    "game",
    [
        read_content(quick(24)),
        read_content(sort(24)),
        read_content(match(24)),
        on_tables(12, 12),
        on_tables(4, 4, 4, 4, 4, 4),
    ],
    ids=["quick", "sort", "match", "two tables", "six tables"],
)
def test_another_round_asks_other_ones_and_all_get_their_turn(game: GameContent) -> None:
    times = Counter(item for round_id in ROUNDS for item in ids(asked_in(game, round_id)))
    assert len({tuple(ids(asked_in(game, round_id))) for round_id in ROUNDS}) > len(ROUNDS) / 10
    assert times.keys() == set(ids(game))
    # Half of them are asked each time, so nobody waits long for any of them.
    assert min(times.values()) > len(ROUNDS) / 4


@pytest.mark.parametrize("count", [4, 11, 12])
def test_a_game_with_no_more_than_that_is_asked_whole(count: int) -> None:
    game = read_content(quick(count))
    assert all(asked_in(game, round_id) == game for round_id in ROUNDS)


def test_a_goal_with_one_question_is_always_asked() -> None:
    game = with_goals(quick(24), [*("A" * 21), "B", "C", None])
    for round_id in ROUNDS:
        assert {it.goal for it in questions(asked_in(game, round_id))} >= {"A", "B", "C"}


def test_every_nest_gets_its_eggs() -> None:
    raw = sort(24)
    nests = [{"id": it, "label": it.upper()} for it in "abcd"]
    # Two nests have a single egg, and a goal has one too, in the fullest nest.
    items = [
        it | {"group": "c" if n == 0 else "d" if n == 1 else "ab"[n % 2], "goal": "AB"[n == 5]}
        for n, it in enumerate(raw["items"])
    ]
    game = read_content(raw | {"groups": nests, "items": items})
    for round_id in ROUNDS:
        asked = asked_in(game, round_id)
        assert isinstance(asked, SortContent)
        assert asked.groups == game.groups  # type: ignore[union-attr]
        eggs = Counter(it.group for it in asked.items)
        assert eggs == {"a": 5, "b": 5, "c": 1, "d": 1}
        assert {it.goal for it in asked.items} == {"A", "B"}


@pytest.mark.parametrize(
    ("sizes", "asked"),
    [
        ((24,), [(12,)]),
        ((9, 4), [(8, 4)]),
        ((12, 12), [(6, 6)]),
        # Only three tables fit: a table with fewer than four gives the last pairs away.
        ((4, 4, 4, 4), [(4, 4, 4)]),
        ((9, 5, 4, 4), [(4, 4, 4)]),
    ],
)
def test_each_table_keeps_enough_pairs(sizes: tuple[int, ...], asked: list[Any]) -> None:
    game = on_tables(*sizes)
    for round_id in ROUNDS:
        found = Counter(it.table for it in questions(asked_in(game, round_id)))  # type: ignore[union-attr]
        assert tuple(sorted(found.values(), reverse=True)) in asked
        # The screen lays them one after the other: tables 1, 2 and 3.
        assert sorted(found) == [*range(1, len(found) + 1)]


def test_the_tables_that_are_picked_have_every_goal() -> None:
    game = on_tables(4, 4, 4, 4, 4, 4, goals="AAAAAAAAAAAAAAAAAAABCCCC")
    for round_id in ROUNDS:
        assert {it.goal for it in questions(asked_in(game, round_id))} == {"A", "B", "C"}


def test_a_question_that_goes_changes_little_for_a_round_that_is_going_on() -> None:
    """Whoever starts the same round again after a deletion gets nearly the same questions."""
    raw = quick(24)
    game = read_content(raw)
    fewer = read_content(raw | {"items": raw["items"][1:]})
    for round_id in ROUNDS:
        before, after = (set(ids(asked_in(it, round_id))) for it in (game, fewer))
        assert len(before & after) >= MOST_QUESTIONS - 1
