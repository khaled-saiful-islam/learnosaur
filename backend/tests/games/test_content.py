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
    check_changed,
    check_content,
    questions,
    read_content,
)
from app.games.samples import SAMPLES, Sample
from tests.sums import is_true, value

Raw = dict[str, Any]


# Of every kind and for every year: about 5 minutes at a child's pace (GAME-6, D-32).
FEWEST, MOST = 10, 12


def some(item: Callable[[int], Raw], count: int) -> list[Raw]:
    return [{"id": f"i{n}", "why": "Because.", **item(n)} for n in range(count)]


GROUPS = [{"id": "a", "label": "Even"}, {"id": "b", "label": "Odd"}]


def sort(count: int = FEWEST, **changes: Any) -> Raw:
    items = some(lambda n: {"text": str(n), "group": "ab"[n % 2]}, count)
    return {"type": "sort", "groups": GROUPS, "items": items, **changes}


def match(count: int = FEWEST) -> Raw:
    return {
        "type": "match",
        "pairs": some(lambda n: {"left": f"{n} + 1", "right": str(n + 1)}, count),
    }


def order(count: int = FEWEST) -> Raw:
    items = some(lambda n: {"ask": "Smallest first", "cards": ["1", "2", str(n + 3)]}, count)
    return {"type": "order", "items": items}


def spot(count: int = FEWEST) -> Raw:
    lines = ["1 + 1 = 2", "1 + 2 = 4"]
    items = some(lambda _: {"ask": "Which?", "lines": lines, "wrong": 1, "fix": "1 + 2 = 3"}, count)
    return {"type": "spot", "items": items}


def quick(count: int = FEWEST) -> Raw:
    items = some(lambda n: {"ask": f"{n} + 0", "choices": ["no", str(n)], "answer": 1}, count)
    return {"type": "quick", "items": items}


SHAPES = [sort, match, order, spot, quick]


def with_first(raw: Raw, **changes: Any) -> Raw:
    """The same game, with something else in its first item."""
    key = "pairs" if raw["type"] == "match" else "items"
    first, *rest = raw[key]
    return {**raw, key: [{**first, **changes}, *rest]}


@pytest.mark.parametrize("shape", SHAPES)
@pytest.mark.parametrize("count", [None, MOST])
def test_a_game_that_fits(shape: Callable[..., Raw], count: int | None) -> None:
    raw = shape() if count is None else shape(count)
    assert check_content(raw).model_dump(mode="json", exclude_none=True) == raw


@pytest.mark.parametrize("shape", SHAPES)
def test_too_few_or_too_many_items(shape: Callable[..., Raw]) -> None:
    for count in (0, FEWEST - 1, MOST + 1):
        with pytest.raises(ValidationError, match=r"at least|It needs 10 to 12 items"):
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
        pytest.param(with_first(match(), table=2), id="a table with one pair"),
        pytest.param(with_first(match(), table=0), id="a table before the first"),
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
        pytest.param(with_first(quick(), choices=["cat", "cat\u200b"]), id="equal to the eye"),
        pytest.param(with_first(quick(), choices=["\u2060", "1"]), id="a choice nobody can see"),
        pytest.param(with_first(quick(), choices=["\ufffc", "1"]), id="where a picture was"),
        pytest.param(
            # Texas. Phones draw it as a plain black flag, like every flag they don't know.
            with_first(
                quick(), ask="\U0001f3f4\U000e0075\U000e0073\U000e0074\U000e0078\U000e007f?"
            ),
            id="a flag nobody can see",
        ),
        pytest.param(with_first(quick(), why="Look\u202e again"), id="letters turned around"),
        pytest.param(with_first(quick(), choices=["\u2b50", "\u2b50\ufe0f"]), id="one star twice"),
        pytest.param(with_first(quick(), choices=["5 cm", "5\u00a0 cm"]), id="other spaces"),
        pytest.param(with_first(quick(), choices=["\u200d", "1"]), id="only a joiner"),
        pytest.param(
            with_first(quick(), choices=["\U0001d159", "1"]), id="only a note without ink"
        ),
        pytest.param(with_first(match(), right="1\x07"), id="a character that isn't a letter"),
        pytest.param(with_first(quick(), choices=["caf\u00e9", "cafe\u0301"]), id="one word twice"),
        *[
            pytest.param(with_first(quick(), choices=["5", f"5{it}"]), id=f"5 twice, {ord(it):x}")
            for it in "\u034f\u115f\u1160\u17b4\u180b\u200d\u2800\u3164\ufe00\ufe0f\uffa0"
            "\U00013441\U00016fe4\U0001d159\U000e0067\U000e0100"
        ],
        pytest.param({}, id="nothing at all"),
    ],
)
def test_what_does_not_fit_is_refused(raw: Raw) -> None:
    with pytest.raises(ValidationError):
        check_content(raw)


@pytest.mark.parametrize(
    "ask",
    [
        "a" * 80,
        "<b>7</b> & 8",
        "Caf\u00e9 \u2212 3 × 4 = \U0001f34e?",
        "\u2764\ufe0f or \u2600\ufe0f?",
        # A teacher and a firefighter, numbers on keys, two flags. Hindi uses the teacher's joiner.
        "\U0001f469\u200d\U0001f3eb or \U0001f468\U0001f3fd\u200d\U0001f692?",
        "1\ufe0f\u20e3 + 2\ufe0f\u20e3 \u2139\ufe0f",
        "\U0001f1f2\U0001f1fe",
        "\U0001f3f4\U000e0067\U000e0062\U000e0065\U000e006e\U000e0067\U000e007f",
        "\U0001f3f4\U000e0067\U000e0062\U000e0077\U000e006c\U000e0073\U000e007f",
        "\u0915\u094d\u200d\u0937",
    ],
)
def test_text_is_kept_exactly_as_written(ask: str) -> None:
    content = check_content(with_first(quick(), ask=ask))
    assert isinstance(content, QuickContent)
    assert content.items[0].ask == ask


def test_capital_letters_count() -> None:
    """A game about capital letters needs both."""
    check_content(with_first(quick(), choices=["London", "london"], answer=0))


def test_a_stored_game_only_needs_the_right_shape() -> None:
    """What we ask of a new game may change later, and an older one must still open."""
    assert len(read_content(quick(3)).model_dump()["items"]) == 3
    read_content(with_first(quick(3), ask="How many\u200b?"))
    with pytest.raises(ValidationError):
        read_content(quick(0))
    with pytest.raises(ValidationError):
        read_content(with_first(quick(3), answer=9))


# ---- The samples. Every answer is worked out again here, not copied. ----


def find(type_: str, year: int) -> Sample:
    [sample] = [it for it in SAMPLES if it.content.type == type_ and it.year == year]
    return sample


def reasons(sample: Sample) -> list[str]:
    content = sample.content
    return [
        item.why for item in (content.pairs if isinstance(content, MatchContent) else content.items)
    ]


def away(number: int, by: int, other: int) -> bool:
    return abs(number - other) == by


def test_one_sample_of_each_type_for_two_years() -> None:
    types = {"sort", "match", "order", "spot", "quick"}
    assert {(it.content.type, it.year) for it in SAMPLES} == {(t, y) for t in types for y in (1, 3)}
    assert len({it.title for it in SAMPLES}) == len(SAMPLES) == 10
    assert {it.subject for it in SAMPLES} == {"maths"}
    for it in SAMPLES:
        # They're as long as games were before D-32, so a round asks only some of them.
        check_changed(it.content.model_dump(mode="json"))
        assert FEWEST <= len(questions(it.content)) <= 24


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
    sums = [
        found
        for why in reasons(sample)
        for found in re.findall(r"\d+(?: [×+\N{MINUS SIGN}] \d+)+ = \d+", why)
    ]
    assert all(is_true(it) for it in sums), sums


# How our reasons say something about numbers, and when it's true.
CLAIMS: list[tuple[str, Callable[..., bool]]] = [
    (r"[Aa]fter (\d+) comes (\d+)", lambda a, b: b == a + 1),
    (r"[Jj]ust before (\d+) comes (\d+)", lambda a, b: b == a - 1),
    (r"^(\d+) comes just before (\d+)", lambda a, b: b == a + 1),
    (r"number just after (\d+) is (\d+)", lambda a, b: b == a + 1),
    (r"number just before (\d+) is (\d+)", lambda a, b: b == a - 1),
    (r"[Dd]ouble (\d+) is (\d+)", lambda a, b: b == 2 * a),
    (r"(\d+) is (\d+) and (\d+) more", lambda a, b, c: a == b + c),
    (r"(\d+) and (\d+) more is (\d+)", lambda a, b, c: c == a + b),
    (r"(\d+) is (?:only |just )?(\d+) (?:away from|more than|less than) (\d+)", away),
    (r"(\d+) is right in the middle of (\d+) and (\d+)", lambda a, b, c: 2 * a == b + c),
    (r"(\d+) tens and (\d+) tens make (\d+) tens", lambda a, b, c: c == a + b),
    (r"(\d+) tens take away (\d+) tens leaves (\d+) tens", lambda a, b, c: c == a - b),
    (r"^(\d+) tens are (\d+)", lambda a, b: b == 10 * a),
    (r"We say (\d+) before (\d+) when we count", lambda a, b: a < b),
    (r"Say (\d+), then count one more: (\d+)", lambda a, b: b == a + 1),
    (r"^Start at (\d+)\. One more is (\d+)", lambda a, b: b == a + 1),
    (r"^Count in fives, (\d+) times\. You land on (\d+)", lambda a, b: b == 5 * a),
    (r"^Count in tens, (\d+) times\. You land on (\d+)", lambda a, b: b == 10 * a),
]


@pytest.mark.parametrize(
    ("said", "is_so"), CLAIMS, ids=lambda it: it if isinstance(it, str) else ""
)
def test_what_a_reason_says_about_numbers_is_true(said: str, is_so: Callable[..., bool]) -> None:
    found = [
        (why, [int(number) for number in claim.groups()])
        for sample in SAMPLES
        for why in reasons(sample)
        for claim in re.finditer(said, why)
    ]
    assert found, "No sample says this any more."
    assert [why for why, numbers in found if not is_so(*numbers)] == []


@pytest.mark.parametrize("sample", SAMPLES, ids=lambda it: it.title)
def test_counting_in_a_reason_goes_in_even_steps(sample: Sample) -> None:
    """ "Start at 4. Count on 3: 5, 6, 7." and "Count in fives, 3 times: 5, 10, 15." """
    for why in reasons(sample):
        if steps := re.search(r"Start at (\d+)\. (Count on|Go back) (\d+): ([\d, ]+)", why):
            start, way, count = int(steps[1]), 1 if steps[2] == "Count on" else -1, int(steps[3])
            expected = [start + way * (n + 1) for n in range(count)]
            assert [int(it) for it in steps[4].split(", ")] == expected, why
        if steps := re.search(r"Count in (fives|tens), (\d+) times: ([\d, ]+)", why):
            size = {"fives": 5, "tens": 10}[steps[1]]
            expected = [size * (n + 1) for n in range(int(steps[2]))]
            assert [int(it) for it in steps[3].split(", ")] == expected, why


def test_what_is_equal_can_lie_on_two_tables() -> None:
    raw = match(12)
    pairs = [
        pair | {"right": str(n % 6), "table": 1 + n // 6} for n, pair in enumerate(raw["pairs"])
    ]
    content = check_content(raw | {"pairs": pairs})
    assert [it.table for it in questions(content)] == [1] * 6 + [2] * 6  # type: ignore[union-attr]
    assert {it.table for it in questions(check_content(match()))} == {1}  # type: ignore[union-attr]


@pytest.mark.parametrize(
    ("raw", "sentence"),
    [
        (with_first(sort(), text="1"), "Two eggs are the same."),
        (sort(groups=[GROUPS[0], {"id": "b", "label": "Even"}]), "Two nests are the same."),
        (sort(count=1), "Each nest needs at least one egg."),
        (with_first(match(), left="1 + 1"), "Two top halves are the same."),
        (with_first(match(), right="2"), "Two bottom halves are the same."),
        (with_first(order(), cards=["1", "1", "2"]), "Two plates are the same."),
        (with_first(spot(), lines=["1 + 1 = 2"] * 2), "Two lines are the same."),
        (
            with_first(spot(), fix="1 + 1 = 2"),
            "What it should say is already one of the lines.",
        ),
        (with_first(quick(), choices=["1", "1"]), "Two answers are the same."),
        (
            with_first(quick(), ask="1\u200b + 0"),
            "There's a hidden character in this. Type it again.",
        ),
    ],
)
def test_a_parent_reads_the_words_of_the_page(raw: Raw, sentence: str) -> None:
    """The page where they change a question shows our sentence, so it can't say "items"."""
    with pytest.raises(ValidationError, match=re.escape(f"Value error, {sentence} [")):
        check_changed(raw)
