"""What a writer writes isn't changed as if it were a sum, if it's not about Maths (GAME-4)."""

from random import Random
from typing import Any

import pytest

from app.games.content import OrderItem, SortItem
from app.making.drafts import Draft, read_draft, signs, without_doubles
from app.making.pairs import named
from app.values import Subject
from tests.making.right_elsewhere import match

WHOLE = ("We got up.", "We ate.", "We went out.")


def read(subject: Subject, **said: Any) -> Draft:
    draft = read_draft(said, None, ["3Xx.01"], Random(5), subject)  # noqa: S311
    assert draft
    return draft


@pytest.mark.parametrize(
    ("subject", "text"),
    [
        ("english", "pages 20-26"),
        ("english", "an 11-year-old"),
        ("english", "a 8-legged spider"),
        ("english", "2 x 4 or 3 * 4"),
        ("humanities", "1914-1918"),
        ("science", "10-20 °C"),
        ("computing", "print(3 * 4 / 2)"),
        ("computing", "x = 20-6"),
        ("computing", "10 101 and 110 010"),
    ],
)
def test_the_text_stays_as_it_is(subject: Subject, text: str) -> None:
    assert signs(text, subject) == text


def test_long_numbers_are_still_easy_to_read() -> None:
    assert signs("150 000 km", "science") == signs("150 000 km") == "150,000 km"


def sort_eggs(subject: Subject, *eggs: tuple[str, str]) -> Draft:
    questions = [{"text": it, "group": nest, "why": "So.", "goal": "3Xx.01"} for it, nest in eggs]
    nests = ["Right", "Wrong"]
    return read(subject, type="sort", title="Capitals", groups=nests, questions=questions)


@pytest.mark.parametrize(("subject", "count"), [("english", 2), ("computing", 2), ("science", 1)])
def test_capitals_make_another_egg_where_they_count(subject: Subject, count: int) -> None:
    draft = sort_eggs(subject, ("London", "Right"), ("london", "wrong"))
    kept = without_doubles(draft.questions, capitals_count=draft.capitals_count)
    assert len(kept) == count


def test_nests_that_differ_only_in_capitals() -> None:
    questions = [
        {"text": it, "group": nest, "why": "So.", "goal": "3Xx.01"}
        for it, nest in (("the first letter of a name", "A"), ("the second letter of cat", "a"))
    ]
    said: dict[str, Any] = {"type": "sort", "title": "Letters", "groups": ["a", "A"]}
    draft = read("english", questions=questions, **said)
    labels = {it.id: it.label for it in draft.groups}
    assert [labels[it.group] for it in draft.questions if isinstance(it, SortItem)] == ["A", "a"]
    assert read_draft(said | {"questions": questions}, None, ["3Xx.01"], Random(5)) is None  # noqa: S311


def test_a_title_is_only_changed_for_sums() -> None:
    letters = match(
        "english", "Letters in a word", {"two": "8", "three": "7", "four": "6", "five": "5"}
    )
    assert named(letters).title == "Letters in a word"


@pytest.mark.parametrize(
    ("ask", "cards", "expected"),
    [
        ("Make a sentence", ["The dog.", "ran after?", "it."], ["The dog", "ran after", "it."]),
        ("Make a sentence", ["Is", "it", "here?"], ["Is", "it", "here?"]),
        ("Make a sentence", ["Wait...", "Dr. No", "is here!"], ["Wait", "Dr. No", "is here!"]),
        # Whole sentences in order: each has its own full stop.
        ("Put these sentences in order", [*WHOLE], [*WHOLE]),
        ("Put the steps in order", [*WHOLE], [*WHOLE]),
    ],
)
def test_only_the_last_card_ends_a_sentence(ask: str, cards: list[str], expected: Any) -> None:
    """With a full stop on a card in the middle, there'd be two sentences."""
    asked = {"ask": ask, "cards": [*cards], "why": "So.", "goal": "3Xx.01"}
    draft = read("english", type="order", title="Sentences", questions=[asked])
    question = draft.questions[0]
    assert isinstance(question, OrderItem)
    assert list(question.cards) == expected
