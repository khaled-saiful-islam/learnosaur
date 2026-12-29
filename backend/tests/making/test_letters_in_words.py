"""What a reason says about the letters of a word. AIs can't count those, and code can (GAME-4)."""

import pytest

from app.games.content import SpotItem
from app.making.by_code import false_reason
from app.making.letters_in_words import is_wrong_about_letters


@pytest.mark.parametrize(
    "why",
    [
        # A real one, in a game for Year 3. Two models had read it and found nothing.
        "The word 'occasion' has two 'c's and two 's's.",
        "The word 'occasion' has two 'c's and a double 's'.",
        "'Beautiful' has three 'u's.",
        "'Small' ends in 'el'.",
        "The word “small” ends with “le”.",
        "The word 'knee' starts with 'n'.",
        "The word 'light' ends in 'ite', not 'ight'.",
        "The word 'frightening' has an 'e' after the 'ning'.",
        "The word 'friend' has an 'i' after the 'e'.",
        "The word 'heavy' has an 'ae' in the middle.",
        "The word 'powerful' has only one 'l'. The word 'full' has only one 'l'.",
        "\u2018Happy\u2019 has no 'p'.",
        "Happy is right. The word 'happy' is spelt with one 'p'.",
    ],
)
def test_what_is_not_so(why: str) -> None:
    assert is_wrong_about_letters(why)


@pytest.mark.parametrize(
    "why",
    [
        "The word 'occasion' has two 'c's and one 's'.",
        "The word 'friendly' has an 'i' before the 'e'.",
        "The word 'frightening' has an 'e' before the 'ning'.",
        "The word 'ancient' has a 'c' after the 'n'.",
        "The word 'heavy' has an 'ea' in the middle.",
        "The word 'powerful' has only one 'l'.",
        "The word 'pretty' has a double 't'.",
        "The word 'bright' ends in 'ight', not 'ite'.",
        "'Knee' starts with a silent 'k'.",
        "'Knee' starts with 'kn', but you only hear the 'n'.",
        # Sounds aren't letters.
        "'Phone' starts with the sound 'f'.",
        "'Phone' starts with an 'f' sound.",
        "'Laugh' ends with 'f' when you say it.",
        # What it doesn't have, and other words in between
        "The word 'late' doesn't have two 't's.",
        "'Hop' ends in one letter, so 'hopping' has two 'p's.",
        "'Swim' has one 'm', but 'swimming' has two 'm's.",
        "Add 'es' to 'box'. 'Boxes' ends in 'es'.",
        "To make 'happier', change the 'y' of 'happy' to an 'i'.",
        "The past of 'swim' is 'swam', not 'swimed'.",
        "One dog has a tail, and two dogs have two tails.",
        "",
    ],
)
def test_what_is_true_or_nothing_we_can_read(why: str) -> None:
    assert not is_wrong_about_letters(why)


def slip(why: str) -> SpotItem:
    lines = ("It was a special ocassion.", "The egg hatched.", "A baby came out.")
    fix = "It was a special occasion."
    return SpotItem(id="i1", ask="Which one is wrong?", lines=lines, wrong=0, fix=fix, why=why)


def test_a_question_with_such_a_reason_is_left_out() -> None:
    wrong, right = (f"The word 'occasion' has two 'c's and {it}." for it in ("two 's's", "one 's'"))
    assert false_reason(slip(wrong), "english") == "letters"
    assert false_reason(slip(right), "english") is None
