"""ILMU's voice reads a bare "14" in Malay, so it only ever gets words."""

import re

import pytest

from app.games.content import MatchContent, check_content
from app.games.samples import SAMPLES, Sample
from app.voice.words import aloud, sentence, words_in


@pytest.mark.parametrize(
    ("written", "said"),
    [
        ("0", "zero"),
        ("14", "fourteen"),
        ("20", "twenty"),
        ("35", "thirty-five"),
        ("100", "one hundred"),
        ("178", "one hundred and seventy-eight"),
        ("905", "nine hundred and five"),
        ("1000", "one thousand"),
        ("1,005", "one thousand and five"),
        ("2305", "two thousand three hundred and five"),
        ("40,000", "forty thousand"),
        ("999999", "nine hundred and ninety-nine thousand nine hundred and ninety-nine"),
        ("3000000", "three million"),
        ("007", "zero zero seven"),
        ("3.5", "three point five"),
        ("0.25", "zero point two five"),
        ("3 × 4 = 12", "three times four equals twelve"),
        ("58 \N{MINUS SIGN} 23", "fifty-eight take away twenty-three"),
        ("20 - 6", "twenty take away six"),
        ("7+8", "seven plus eight"),
        ("12 ÷ 3", "twelve divided by three"),
        ("3 < 5", "three is less than five"),
        ("9 > 2", "nine is more than two"),
        ("50%", "fifty percent"),
        ("Less than 10", "Less than ten"),
        ("Count: 5, 10, 15.", "Count: five, ten, fifteen."),
        ("It's 45.", "It's forty-five."),
        ("a 3-digit number", "a three-digit number"),
        ("The long-neck eats.", "The long-neck eats."),
        ("Which one is wrong?", "Which one is wrong?"),
        ("  two   spaces ", "two spaces"),
        ("恐龙", "恐龙"),
    ],
)
def test_numbers_and_signs_become_words(written: str, said: str) -> None:
    assert aloud(written) == said


@pytest.mark.parametrize(
    ("written", "said"),
    [
        ("14", "Fourteen."),
        ("Which nest?", "Which nest?"),
        ("Well done!", "Well done!"),
        ("It's 45.", "It's forty-five."),
        ("Opening…", "Opening…"),
        ("McDonald", "McDonald."),
        ("恐龙", "恐龙."),
        ("After 5 comes 6. 7 is too many.", "After five comes six. Seven is too many."),
        ("Is it 3? 3 is odd", "Is it three? Three is odd."),
        ("3.5 is more than 3", "Three point five is more than three."),
    ],
)
def test_a_lone_word_is_said_as_a_sentence(written: str, said: str) -> None:
    assert sentence(written) == said


def strings_in(sample: Sample) -> frozenset[str]:
    return words_in(sample.content)


@pytest.mark.parametrize("sample", SAMPLES, ids=lambda it: it.title)
def test_nothing_is_left_for_the_voice_to_guess(sample: Sample) -> None:
    for text in strings_in(sample):
        assert not re.search(r"[\d×÷+=<>%\N{MINUS SIGN}]", aloud(text)), text


def test_the_words_of_a_game() -> None:
    pairs = [
        {"id": f"i{n}", "left": f"{n} + 1", "right": str(n + 1), "why": f"Why {n}"}
        for n in range(14)
    ]
    content = check_content({"type": "match", "pairs": [{**pairs[0], "say": "Hello"}, *pairs[1:]]})
    assert isinstance(content, MatchContent)
    words = words_in(content)
    assert {"0 + 1", "1", "Why 0", "Hello"} <= words
    assert words.isdisjoint({"i0", "match", "pairs"})


def test_every_text_of_every_type_can_be_said() -> None:
    said = {it.content.type: strings_in(it) for it in SAMPLES if it.year == 1}
    assert "Less than 10" in said["sort"]
    assert "Smallest first" in said["order"]
    assert {"1 + 1 = 2", "Which one is wrong?"} <= said["spot"]
    assert "Start at 1. Count on 2: 2, 3." in said["quick"]
