"""A game that doesn't fit its shape never reaches a family."""

import re
from collections.abc import Callable
from typing import Any

import pytest
from pydantic import ValidationError

from app.games.content import (
    MatchContent,
    OrderContent,
    QuickContent,
    SortContent,
    SpotContent,
    check_content,
)
from app.games.samples import SAMPLES, Sample

Raw = dict[str, Any]


def ten(item: Callable[[int], Raw], count: int = 10) -> list[Raw]:
    return [{"id": f"i{n}", "why": "Because.", **item(n)} for n in range(count)]


GROUPS = [{"id": "a", "label": "Even"}, {"id": "b", "label": "Odd"}]


def sort(count: int = 10, **changes: Any) -> Raw:
    items = ten(lambda n: {"text": str(n), "group": "ab"[n % 2]}, count)
    return {"type": "sort", "groups": GROUPS, "items": items, **changes}


def match(count: int = 10) -> Raw:
    return {
        "type": "match",
        "pairs": ten(lambda n: {"left": f"{n} + 1", "right": str(n + 1)}, count),
    }


def order(count: int = 10) -> Raw:
    items = ten(lambda n: {"ask": "Smallest first", "cards": ["1", "2", str(n + 3)]}, count)
    return {"type": "order", "items": items}


def spot(count: int = 10) -> Raw:
    lines = ["1 + 1 = 2", "1 + 2 = 4"]
    items = ten(lambda _: {"ask": "Which?", "lines": lines, "wrong": 1, "fix": "1 + 2 = 3"}, count)
    return {"type": "spot", "items": items}


def quick(count: int = 10) -> Raw:
    items = ten(lambda n: {"ask": f"{n} + 0", "choices": ["no", str(n)], "answer": 1}, count)
    return {"type": "quick", "items": items}


SHAPES = [sort, match, order, spot, quick]


def with_first(raw: Raw, **changes: Any) -> Raw:
    """The same game, with something else in its first item."""
    key = "pairs" if raw["type"] == "match" else "items"
    first, *rest = raw[key]
    return {**raw, key: [{**first, **changes}, *rest]}


@pytest.mark.parametrize("shape", SHAPES)
@pytest.mark.parametrize("count", [10, 15])
def test_a_game_that_fits(shape: Callable[..., Raw], count: int) -> None:
    raw = shape(count)
    assert check_content(raw).model_dump(mode="json", exclude_none=True) == raw


@pytest.mark.parametrize("shape", SHAPES)
@pytest.mark.parametrize("count", [0, 9, 16])
def test_too_few_or_too_many_items(shape: Callable[..., Raw], count: int) -> None:
    with pytest.raises(ValidationError):
        check_content(shape(count))


@pytest.mark.parametrize(
    "raw",
    [
        pytest.param(with_first(sort(), group="c"), id="a group that doesn't exist"),
        pytest.param(with_first(sort(), text="1"), id="the same thing to sort twice"),
        pytest.param(sort(groups=GROUPS[:1]), id="one group"),
        pytest.param(sort(groups=[*GROUPS, {"id": "c", "label": "Big"}]), id="an empty group"),
        pytest.param(sort(groups=[GROUPS[0], {"id": "b", "label": "Even"}]), id="equal groups"),
        pytest.param(sort(groups=[GROUPS[0], {"id": "a", "label": "Odd"}]), id="equal group IDs"),
        pytest.param(with_first(match(), right="2"), id="two right sides that are equal"),
        pytest.param(with_first(match(), right=" 2 "), id="equal apart from spaces"),
        pytest.param(with_first(match(), left="1 + 1"), id="two left sides that are equal"),
        pytest.param(with_first(order(), cards=["1", "1", "2"]), id="equal cards"),
        pytest.param(with_first(order(), cards=["1", "2"]), id="two cards"),
        pytest.param(with_first(order(), cards=list("123456")), id="six cards"),
        pytest.param(with_first(spot(), wrong=2), id="a mistake outside the lines"),
        pytest.param(with_first(spot(), wrong=-1), id="a mistake before the lines"),
        pytest.param(with_first(spot(), wrong="1"), id="a position that isn't a number"),
        pytest.param(with_first(spot(), fix="1 + 2 = 4"), id="a fix that's the mistake again"),
        pytest.param(with_first(spot(), lines=["1", "1"]), id="equal lines"),
        pytest.param(with_first(quick(), answer=2), id="an answer outside the choices"),
        pytest.param(with_first(quick(), answer=True), id="an answer that isn't a position"),
        pytest.param(with_first(quick(), choices=["0", "0"]), id="equal choices"),
        pytest.param(with_first(quick(), choices=["0"], answer=0), id="one choice"),
        pytest.param(with_first(quick(), ask="a" * 81), id="text over 80 characters"),
        pytest.param(with_first(quick(), why="a" * 161), id="a reason over 160 characters"),
        pytest.param(with_first(quick(), ask="  "), id="nothing to read"),
        pytest.param(with_first(quick(), why=""), id="no reason"),
        pytest.param(with_first(quick(), id="i1"), id="two items with the same ID"),
        pytest.param(with_first(quick(), hint="Look!"), id="something extra"),
        pytest.param({**quick(), "type": "race"}, id="a type we don't have"),
        pytest.param({}, id="nothing at all"),
    ],
)
def test_what_does_not_fit_is_refused(raw: Raw) -> None:
    with pytest.raises(ValidationError):
        check_content(raw)


@pytest.mark.parametrize("ask", ["a" * 80, "<b>7</b> & 8"])
def test_text_is_kept_exactly_as_written(ask: str) -> None:
    content = check_content(with_first(quick(), ask=ask))
    assert isinstance(content, QuickContent)
    assert content.items[0].ask == ask


def test_capital_letters_count() -> None:
    """A game about capital letters needs both."""
    check_content(with_first(quick(), choices=["London", "london"], answer=0))


# ---- The samples. Every answer is worked out again here, not copied. ----


def value(sum_: str) -> int:
    """Work out something like 3 × 4 or 20 - 6 + 1, from left to right with × first."""
    signs = {"×": "*", "\N{MINUS SIGN}": "-"}
    plain = "".join(signs.get(letter, letter) for letter in sum_)
    assert re.fullmatch(r"\d+( [-+*] \d+)*", plain), sum_
    total = 0
    for sign, product in re.findall(r"(^|[-+] )(\d+(?: \* \d+)*)", plain):
        worth = 1
        for factor in product.split(" * "):
            worth *= int(factor)
        total += -worth if sign == "- " else worth
    return total


def is_true(line: str) -> bool:
    left, right = line.split(" = ")
    return value(left) == value(right)


def find(type_: str, year: int) -> Sample:
    [sample] = [it for it in SAMPLES if it.content.type == type_ and it.year == year]
    return sample


def test_one_sample_of_each_type_for_two_years() -> None:
    types = {"sort", "match", "order", "spot", "quick"}
    assert {(it.content.type, it.year) for it in SAMPLES} == {(t, y) for t in types for y in (1, 3)}
    assert len({it.title for it in SAMPLES}) == len(SAMPLES) == 10
    assert {it.subject for it in SAMPLES} == {"maths"}


@pytest.mark.parametrize("sample", SAMPLES, ids=lambda it: it.title)
def test_a_sample_for_young_children_is_short(sample: Sample) -> None:
    content = sample.content
    items = content.pairs if isinstance(content, MatchContent) else content.items
    assert len(items) == 10 if sample.year == 1 else 10 <= len(items) <= 15


def test_the_rounding_game() -> None:
    content = find("sort", 3).content
    assert isinstance(content, SortContent)
    labels = {group.id: int(group.label) for group in content.groups}
    for item in content.items:
        number = int(item.text)
        assert labels[item.group] == (number + 5) // 10 * 10, item


def test_the_big_and_small_game() -> None:
    content = find("sort", 1).content
    assert isinstance(content, SortContent)
    labels = {group.id: group.label for group in content.groups}
    for item in content.items:
        expected = "Less than 10" if int(item.text) < 10 else "10 or more"
        assert labels[item.group] == expected, item


def test_the_times_table_game() -> None:
    content = find("match", 3).content
    assert isinstance(content, MatchContent)
    assert all(value(pair.left) == value(pair.right) for pair in content.pairs)


def test_the_one_more_game() -> None:
    content = find("match", 1).content
    assert isinstance(content, MatchContent)
    for pair in content.pairs:
        assert int(pair.right) == int(pair.left.removeprefix("1 more than ")) + 1


@pytest.mark.parametrize("year", [1, 3])
def test_the_line_up_games(year: int) -> None:
    content = find("order", year).content
    assert isinstance(content, OrderContent)
    for item in content.items:
        numbers = [value(card) for card in item.cards]
        assert numbers == sorted(set(numbers), reverse=item.ask == "Biggest first"), item
        assert item.ask in {"Smallest first", "Biggest first"}


@pytest.mark.parametrize("year", [1, 3])
def test_the_find_the_mistake_games(year: int) -> None:
    content = find("spot", year).content
    assert isinstance(content, SpotContent)
    for item in content.items:
        assert [n for n, line in enumerate(item.lines) if not is_true(line)] == [item.wrong], item
        assert is_true(item.fix)
        assert item.fix.split(" = ")[0] == item.lines[item.wrong].split(" = ")[0]


@pytest.mark.parametrize("year", [1, 3])
def test_the_quick_games(year: int) -> None:
    content = find("quick", year).content
    assert isinstance(content, QuickContent)
    for item in content.items:
        right = [n for n, choice in enumerate(item.choices) if value(choice) == value(item.ask)]
        assert right == [item.answer], item


@pytest.mark.parametrize("sample", SAMPLES, ids=lambda it: it.title)
def test_every_sum_in_a_reason_is_true(sample: Sample) -> None:
    """A wrong explanation teaches something false too."""
    content = sample.content
    items = content.pairs if isinstance(content, MatchContent) else content.items
    sums = [
        found
        for item in items
        for found in re.findall(r"\d+(?: [×+\N{MINUS SIGN}] \d+)+ = \d+", item.why)
    ]
    assert all(is_true(it) for it in sums), sums
