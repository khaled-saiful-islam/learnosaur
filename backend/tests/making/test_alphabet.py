"""Alphabetical order, which code can work out for certain (GAME-4)."""

import pytest

from app.making.answers import in_order, put_in_order

ANT = ["ant", "bee", "cat"]


@pytest.mark.parametrize(
    "ask",
    [
        "Put these words in alphabetical order",
        "Put these words in alphabetical order.",
        "Put the words in alphabetical order!",
        "Put them in alphabetical order",
        "Put these in ABC order",
        "Put these 3 words in ABC order.",
        "Put these three names in alphabetical order",
        "Put these animals in alphabetical order.",
        "Can you put these words in alphabetical order?",
        "Write these words in alphabetical order.",
        "Sort these words alphabetically",
        "Order the words alphabetically.",
        "Put these words in order of the alphabet",
        "Put these words in dictionary order",
        "Alphabetical order",
        "In alphabetical order",
        "ABC order: A to Z",
        "Put these words in order from A to Z",
        "Put these words in alphabetical order, A-Z.",
        "Put these words in alphabetical order (A to Z)",
        "A to Z",
        "Put these words in ABC order by their first letter",
        "Put these words in alphabetical order by the first two letters.",
        "Start with the word that comes first in the alphabet",
        "Start with the first word in the alphabet",
        "Start with the one that's first in the alphabet.",
        "Begin with the word which comes first in alphabetical order",
        "Start with the word that comes first in a dictionary.",
        "First in the alphabet first",
        "Put these words in ABC order. Start with the word that comes first in the alphabet.",
    ],
)
def test_words_from_a_to_z(ask: str) -> None:
    assert in_order(ask, ANT) is True
    assert in_order(ask, ["bee", "ant", "cat"]) is False
    assert in_order(ask, ANT[::-1]) is False
    assert put_in_order(ask, ["cat", "ant", "bee"]) == ANT


@pytest.mark.parametrize(
    "ask",
    [
        "Put these words in reverse alphabetical order",
        "Put these words in alphabetical order from Z to A",
        "Z to A",
        "Start with the word that comes last in the alphabet.",
        "Start with the last word in the alphabet",
        "Put these words in ABC order, Z to A. Start with the last word in the alphabet.",
    ],
)
def test_words_from_z_to_a(ask: str) -> None:
    assert in_order(ask, ANT[::-1]) is True
    assert in_order(ask, ANT) is False
    assert put_in_order(ask, ["cat", "ant", "bee"]) == ANT[::-1]


@pytest.mark.parametrize(
    "ask",
    [
        "Put these words in order",
        "Put these words in order to make a sentence",
        "Don't put these words in alphabetical order",
        "Put these words in alphabetical order by their last letter",
        "Put these words in alphabetical order by their second letter",
        "Put these words in alphabetical order, but start with the shortest",
        "Put these words backwards in alphabetical order",
        "Put these numbers in alphabetical order",
        "Which word comes first in the alphabet?",
        "Start with the word that comes first in the story",
        "Start with the word that comes first",
        "Start with the first letter of the alphabet",
        "End with the word that comes first in the alphabet",
        "Start with the word that comes second in the alphabet",
        "Which is not in alphabetical order?",
        # Backwards, or twice backwards?
        "Put these words in reverse alphabetical order, Z to A",
        # The two sentences don't say the same.
        "A to Z. Start with the word that comes last in the alphabet.",
        "Put these words in ABC order. Then find the verb.",
        "Shortest word first",
    ],
)
def test_a_sentence_we_only_half_understand(ask: str) -> None:
    for cards in (ANT, ANT[::-1], ["bee", "ant", "cat"]):
        assert in_order(ask, cards) is None
        assert put_in_order(ask, cards) is None


ABC = "Put these words in alphabetical order"


@pytest.mark.parametrize(
    ("cards", "right"),
    [
        # Capitals don't matter, and a shorter word comes before a longer one that starts with it.
        (["Zoe", "adam", "Ben"], ["adam", "Ben", "Zoe"]),
        (["carpet", "car", "cart"], ["car", "carpet", "cart"]),
        (["d", "B", "a"], ["a", "B", "d"]),
        (["école", "dog", "fish"], ["dog", "école", "fish"]),
        (["it's", "is", "isn't"], ["is", "isn't", "it's"]),
        (["ice cream", "cake", "jelly"], ["cake", "ice cream", "jelly"]),
        # These are numbers, days and months too, and here only their letters count.
        (["two", "three", "one"], ["one", "three", "two"]),
        (["Monday", "Friday", "Sunday"], ["Friday", "Monday", "Sunday"]),
        (["June", "April", "May"], ["April", "June", "May"]),
        (["minute", "hour", "second"], ["hour", "minute", "second"]),
    ],
)
def test_the_right_order(cards: list[str], right: list[str]) -> None:
    assert put_in_order(ABC, cards) == right
    assert in_order(ABC, right) is True
    assert in_order(ABC, cards) is False


@pytest.mark.parametrize(
    "cards",
    [
        # People don't agree: is it "newyork", or first "new"?
        ["Newark", "New York", "Oslo"],
        ["sock", "T-shirt", "trousers"],
        # Nor on whether "the" counts.
        ["the cat", "a dog", "an egg"],
        ["1st", "2nd", "3rd"],
        ["ант", "bee", "cat"],
        ["Hello!", "Bye.", "Hi?"],
    ],
)
def test_words_we_cannot_put_in_order_for_certain(cards: list[str]) -> None:
    assert in_order(ABC, cards) is None
    assert put_in_order(ABC, cards) is None


@pytest.mark.parametrize(
    ("ask", "cards"),
    [
        (ABC, ["Polish", "polish", "queen"]),
        ("Put these words in ABC order by their first letter", ["ant", "apple", "bee"]),
        ("Put these words in ABC order by their first two letters", ["star", "stop", "tree"]),
    ],
)
def test_two_that_could_change_places(ask: str, cards: list[str]) -> None:
    """A child who's right could be told they're wrong."""
    assert in_order(ask, cards) is False
    assert put_in_order(ask, cards) is None
