"""ILMU's voice reads a bare "14" in Malay, so it only ever gets words."""

import re

import pytest

from app.games.content import MatchContent, check_content
from app.games.samples import SAMPLES, Sample
from app.voice.words import aloud, sentence, words_in
from tests.voice.hard_phrases import HARD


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


@pytest.mark.parametrize(("written", "said"), HARD.items())
def test_the_words_of_made_games(written: str, said: str) -> None:
    assert aloud(written) == said


MORE = {
    "fractions": [
        ("2/2", "two halves"),
        ("9/20", "nine over twenty"),
        ("17/100", "seventeen over one hundred"),
        ("1/1000", "one over one thousand"),
        ("3/1", "three over one"),
        ("1/0", "one over zero"),
        ("5.5/10", "five point five over ten"),
        ("1 1/11", "one and one over eleven"),
        ("10 1/10", "ten and one over ten"),
        ("½ of 8", "one half of eight"),
        ("2¼", "two and a quarter"),
        ("1/2, 1/4", "one half, one quarter"),
        ("1/2 1/4", "one half one quarter"),
        ("2 1/2 hours", "two and a half hours"),
        ("1/2 hour", "half an hour"),
        ("3/4 hour", "three quarters of an hour"),
        ("12 / 3", "twelve divided by three"),
        ("and/or", "and or"),
        ("1 and 1/2 hours is 90 minutes.", "one and a half hours is ninety minutes."),
        ("It's nearly 1 and 1/3 is less.", "It's nearly one and one third is less."),
        ("1/2 an hour is 30 mins", "half an hour is thirty minutes"),
        ("4/100 is 1/25.", "four over one hundred is one over twenty-five."),
        ("3/24", "three over twenty-four"),
    ],
    "times": [
        ("12:00", "twelve o'clock"),
        ("9:00 am", "nine A M"),
        ("3 p.m.", "three P M"),
        ("Tea is at 3pm.", "Tea is at three P M."),
        ("2.30 pm", "two thirty P M"),
        ("23:59", "twenty-three fifty-nine"),
        ("00:00", "zero hundred"),
        ("09:00", "oh nine hundred"),
        ("4:4", "four to four"),
        ("25:10", "twenty-five to ten"),
        ("2 hrs 5 mins", "two hours five minutes"),
        ("3 o'clock", "three o'clock"),
        ("10 to 4", "ten to four"),
        ("1 May 2026", "the first of May two thousand and twenty-six"),
        ("On the 3rd of June", "On the third of June"),
        ("On the 3 June", "On the third of June"),
        ("40 May", "forty May"),
        ("a 24-hour clock", "a twenty-four-hour clock"),
        ("The ratio 10:15 is 2:3.", "The ratio ten to fifteen is two to three."),
    ],
    "units": [
        ("1 cm", "one centimeter"),
        ("0 mm", "zero millimeters"),
        ("100g", "one hundred grams"),
        ("1 L", "one litre"),
        ("1 °C", "one degree Celsius"),
        ("20°C is warmer", "twenty degrees Celsius is warmer"),
        ("1 1/2 kg", "one and a half kilograms"),
        ("1 m²", "one square meter"),
        ("50 km/h", "fifty kilometers per hour"),
        ("£2/kg", "two pounds per kilogram"),
        ("How many cm are in 1 m?", "How many centimeters are in one meter?"),
        ("How many g are in a kg?", "How many grams are in a kilogram?"),
        ("100 mm = ? cm", "one hundred millimeters equals what centimeters"),
        ("6 m \N{MINUS SIGN} 2 m", "six meters take away two meters"),
        ("6 m - 2 m", "six meters take away two meters"),
        ("If m = 5, what is 2m?", "If M equals five, what is two M?"),
        ("A 3 m rope", "A three meter rope"),
        ("the 5 cm side", "the five centimeter side"),
        ("a 90° angle", "a ninety degree angle"),
        ("A 1.5 kg bag", "A one point five kilogram bag"),
        ("A 3 cm by 4 cm card", "A three centimeters by four centimeters card"),
        ("The 5 m is cut in half", "The five meters is cut in half"),
        ("A 20p coin", "A twenty pence coin"),
        ("5 mice", "five mice"),
        ("Go 3 m, then stop.", "Go three meters, then stop."),
    ],
    "money and percent": [
        ("£1", "one pound"),
        ("£1.01", "one pound and one penny"),
        ("1p", "one penny"),
        ("2p", "two pennies"),
        ("9p", "nine pennies"),
        ("10p", "ten pence"),
        ("How many p?", "How many p?"),
        ("3/10 is less than 4/9.", "three over ten is less than four over nine."),
        ("2/5 and 5/6", "two fifths and five sixths"),
        ("£0.01", "one penny"),
        ("£1,250", "one thousand two hundred and fifty pounds"),
        ("£5.00", "five pounds"),
        ("£2.5", "two point five pounds"),
        ("$0.25", "twenty-five cents"),
        ("$3.10", "three dollars ten"),
        ("RM 5", "five ringgit"),
        ("RM0.50", "fifty sen"),
        ("€2.20", "two euros twenty"),
        ("£5 \N{MINUS SIGN} £3.20", "five pounds take away three pounds twenty"),
        ("100 %", "one hundred percent"),
        ("20% is less than 50%.", "twenty percent is less than fifty percent."),
    ],
    "below zero, and decimals": [
        ("\N{MINUS SIGN}1/2", "minus one half"),
        ("-7 is colder", "minus seven is colder"),
        ("from \N{MINUS SIGN}2 to 3", "from minus two to three"),
        ("5\N{MINUS SIGN}3", "five take away three"),
        ("4 \N{MINUS SIGN} (\N{MINUS SIGN}2)", "four take away minus two"),
        ("0.5 + 0.05", "nought point five plus nought point nought five"),
        ("10.30", "ten point three nought"),
        ("0", "zero"),
        ("1,234.5", "one thousand two hundred and thirty-four point five"),
        ("10\N{THIN SPACE}000", "ten thousand"),
        ("5 000", "five thousand"),
        ("1 500 000", "one million five hundred thousand"),
        ("Round 1 249 000.", "Round one million two hundred and forty-nine thousand."),
        ("Round 45 000 000.", "Round forty-five million."),
        ("12 500", "twelve thousand five hundred"),
        ("2 400 ÷ 3", "two thousand four hundred divided by three"),
        ("7 008", "seven thousand and eight"),
        ("3 100 g bags", "three one hundred grams bags"),
    ],
    "sums": [
        ("Add them (3 + 4 = 7). Stop.", "Add them, three plus four equals seven. Stop."),
        ("Solid (3D) shapes", "Solid, three D, shapes"),
        ("Use signs (=, <).", "Use signs, equals, is less than."),
        ("The point (3, 4)", "The point, three, four"),
        ("2 × (1 + 1)", "two times open bracket one plus one close bracket"),
        ("7 + 8 = ?", "seven plus eight equals what?"),
        ("6 + ?", "six plus what?"),
        ("1 + 9 makes 10. So ? is 9.", "one plus nine makes ten. So what is nine."),
        ("Is it 3 ? No.", "Is it three ? No."),
        ("? \N{MINUS SIGN} 4 = 9", "what take away four equals nine"),
        ("□ + 3 = 10", "what plus three equals ten"),
        ("Half of □ is 6", "Half of what is six"),
        ("20 is □ than 15", "twenty is what than fifteen"),
        ("3/□ = 6/8", "three over what equals six over eight"),
        ("□/4 = 1/2", "what over four equals one half"),
        ("£1 = □p", "one pound equals what pence"),
        ("1 m = □ cm", "one meter equals what centimeters"),
        ("□ g + 5 g = 9 g", "what grams plus five grams equals nine grams"),
        ("Is 5 odd ?", "Is five odd ?"),
        ("★ + ★ = 8", "star plus star equals eight"),
        ("🍎 + 2 = 5", "red apple plus two equals five"),
        ("28\N{EN DASH}31 days", "twenty-eight to thirty-one days"),
        ("5 - 5 = 0", "five take away five equals zero"),
        ("3-5=-2", "three take away five equals minus two"),
        ("Look - 5 is odd.", "Look - five is odd."),
        ("5³ = 125", "five cubed equals one hundred and twenty-five"),
        ("1 ≤ 2", "one is less than or equal to two"),
        ("3 ≠ 4", "three is not equal to four"),
        ("5 → 10", "five goes to ten"),
        ("a + 3", "A plus three"),
        ("Is a 5 there?", "Is a five there?"),
        ("salt & 3", "salt and three"),
    ],
    "words to find": [
        ("Yesterday I ___ my toy to school.", "Yesterday I blank my toy to school."),
        ("___ coming to the party.", "blank coming to the party."),
        ("Do not go ____.", "Do not go blank."),
        ("r__n", "r blank n"),
        ("___ain", "blank ain"),
        ("At 5 o'clock we ___ home.", "At five o'clock we blank home."),
        ("5, 10, ___, 20", "five, ten, what, twenty"),
        ("___ + 3 = 10", "what plus three equals ten"),
        ("___ g + 5 g = 9 g", "what grams plus five grams equals nine grams"),
        ("3 + ___ = 10", "three plus what equals ten"),
    ],
    "orders and rows": [
        ("2nd", "second"),
        ("4th", "fourth"),
        ("5th", "fifth"),
        ("8th", "eighth"),
        ("9th", "ninth"),
        ("12th", "twelfth"),
        ("20th", "twentieth"),
        ("100th", "one hundredth"),
        ("two 25s", "two twenty-fives"),
        ("6s, 20s and 100s", "sixes, twenties and hundreds"),
        ("0,2,4,6 or 8", "zero, two, four, six or eight"),
        ("5, 10, 15, ...", "five, ten, fifteen, ..."),
        ("5, 10, ?, 20", "five, ten, what, twenty"),
        ("a 2-digit number", "a two-digit number"),
        ("NE", "N E"),
    ],
}


@pytest.mark.parametrize(
    ("written", "said"), [pair for pairs in MORE.values() for pair in pairs], ids=str
)
def test_how_else_it_can_be_written(written: str, said: str) -> None:
    assert aloud(written) == said


def test_a_clock_never_gives_the_answer_away() -> None:
    """In a game that asks for the words of "2:15", hearing "quarter past two" is the answer."""
    assert "quarter" not in aloud("2:15")
    assert "half" not in aloud("2:30")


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


LEFT_TO_GUESS = re.compile(r"[\d×÷+=<>%/()°²³£$€_&\N{MINUS SIGN}]")


def strings_in(sample: Sample) -> frozenset[str]:
    return words_in(sample.content)


@pytest.mark.parametrize("sample", SAMPLES, ids=lambda it: it.title)
def test_nothing_is_left_for_the_voice_to_guess(sample: Sample) -> None:
    for text in strings_in(sample):
        assert not LEFT_TO_GUESS.search(aloud(text)), text


@pytest.mark.parametrize("written", [*HARD, *(it for pairs in MORE.values() for it, _ in pairs)])
def test_nothing_of_a_made_game_is_left_to_guess(written: str) -> None:
    said = aloud(written)
    assert not LEFT_TO_GUESS.search(said)
    # Words stay as they are, however often they go through it.
    assert aloud(said) == said


def test_the_words_of_a_game() -> None:
    pairs = [
        {"id": f"i{n}", "left": f"{n} + 1", "right": str(n + 1), "why": f"Why {n}"}
        for n in range(12)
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
