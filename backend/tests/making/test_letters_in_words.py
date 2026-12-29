"""What a reason says about the letters of a word. AIs can't count those, and code can (GAME-4)."""

import pytest

from app.games.content import SpotItem
from app.making.by_code import false_reason
from app.making.letters_in_words import is_wrong_about_letters


@pytest.mark.parametrize(
    "why",
    [
        # The first is a real one, in a game for Year 3. Two models had read it and found nothing.
        "The word 'occasion' has two 'c's and two 's's.",
        "The word 'occasion' has two 'c's and a double 's'.",
        "'Occasion' contains two 's's.",
        "'Tomorrow' is spelled with two 'm's.",
        "'Tomorrow' has two 'm's and one 'r'.",
        "Happy is right. The word 'happy' is spelt with one 'p'.",
        "Remember this one! 'Necessary' has two 'c's and one 's'.",
        "'Beautiful' has three 'u's.",
        "'Banana' has two 'a's.",
        "'Rabbit' has one 'b'.",
        "'Happy' has no 'p'.",
        "The word 'different' has one 'f'.",
        "The word 'letter' has a double 'e'.",
        "'Small' ends in 'el'.",
        "The word “small” ends with “le”.",
        "\u2018Camel\u2019 ends in \u2018le\u2019.",
        "'Boxes' ends with 'ex'.",
        "The word 'knee' starts with 'n'.",
        "'Mum' starts with 'm' and ends with 'n'.",
        "'Friend' has an 'e' before the 'i'.",
        "'Definitely' has an 'a' before the 't'.",
        "The word 'frightening' has an 'e' after the 'ning'.",
        "The word 'heavy' has an 'ae' in the middle.",
        "'Tomorrow' has a silent 'k'.",
    ],
)
def test_what_is_not_so(why: str) -> None:
    assert is_wrong_about_letters(why)


# An untrue alarm costs a good question, or stops a parent who's right. So a sentence that says more
# than we can read is left to the models. QA wrote these. Our first version called many untrue.
@pytest.mark.parametrize(
    "why",
    [
        "'Ocassion' has one 'c', but it should have two 'c's.",
        "'Untill' has two 'l's, but we write it with one 'l'.",
        "'Hoping' has one 'p', but this sentence needs two 'p's.",
        "'Until' has one 'l', not two 'l's.",
        "'Always' has only one 'l', not a double 'l'.",
        "'Friend' has an 'i' before the 'e', not an 'e' before the 'i'.",
        "'Until' has no double 'l'.",
        "'Hoping' has no double 'p', because the 'o' is long.",
        "'Box' ends in 'x', so the plural ends in 'es'.",
        "'Baby' ends in 'y', so the plural ends in 'ies'.",
        "'Swim' has one 'm', but swimming has two 'm's.",
        "'Stop' has a double 'p' when we add 'ed'.",
        "'Big' has one 'g', but it gets two 'g's before 'er'.",
        "'Puppy' has two 'p's in the middle.",
        "'Cheese' has two 'e's in the middle.",
        "'Cheese' has two 'e's.",
        "'Beginning' has one 'g' and a double 'n'.",
        "'Sheep' has no 's' at the end when there are many.",
        "'Argument' has no 'e' after the 'u'.",
        "'Buses' ends with only one 's'.",
        "'Skills' ends with one 's' because there are many.",
        "'Piece' has an 'i' before the 'e' because there's no 'c' before them.",
        "'Lamb' has no 'b' sound at the end.",
        "'Knight' has no 'k' sound, but we still write the 'k'.",
        "'Phone' has one 'f' sound, and we write it 'ph'.",
        "'Circus' has two 's' sounds, one at each end.",
        "'Knot' has a silent 'k', so you think it starts with 'n'.",
        "'Full' has two 'l's, but as an ending it has only one 'l'.",
        "'Travelling' has two 'l's in British English and one 'l' in American English.",
        "'Happily' starts with 'happy', but the 'y' changes to an 'i'.",
        "'Wish' ends in 'sh', so add 'es'.",
        "'Wish' ends in 's', 'x', 'ch' or 'sh', so add 'es'.",
        "'Ful' has one 'l', but full has two 'l's.",
        "'Hour' starts with 'o' if you say it aloud.",
        "'Unicorn' starts with 'y' if you only listen.",
        "'Knee' starts with 'n' as a sound, but you write 'kn'.",
        "'Chef' starts with 'sh' to your ears.",
        "'Hour' starts with 'h', but the 'h' is silent, so use 'an'.",
        "'Umbrella' starts with 'u', a vowel, so use 'an'.",
        "'University' starts with a 'y' sound, so use 'a'.",
        "'Cat' starts with 'c', so in this code it starts with 'd'.",
        "'Girls' ends with 's', so the apostrophe goes after the 's'.",
        "'James' ends in 's', and you can add an apostrophe.",
        "'Cannot' has two 'n's, but 'can't' has one 'n'.",
        "'Isn't' is 'is not' with an apostrophe for the 'o'.",
        "'Ride' has a magic 'e' at the end, so the 'i' is long.",
        "'Kit' has a short 'i'. Add an 'e' and it's 'kite'.",
        "'Lollipop' has two 'l's in the middle and one at the start.",
        "'Pepper' has two 'p's in the middle, because the 'e' is short.",
        "'Freeze' has two 'e's before the 'z'.",
        "'Classes' has two 's's before the 'es'.",
        "'Tooth' has two 'o's, and 'teeth' has two 'e's.",
        "'Feet' has two 'e's and no 's'.",
        "'Teeth' has no 's', but there are many of them.",
        "'Potato' ends in 'o', so add 'es': potatoes.",
        "'Potato' ends in 'o', so the plural ends with 'es'.",
        "'Key' ends in 'ey', so only add 's'.",
        "'Toy' ends in a vowel and 'y', so only add 's'.",
        "'Fly' ends in 'y', so with 'he' it ends in 'ies'.",
        "'Try' ends in 'y', so the past ends in 'ied'.",
        "'Smile' ends in 'e', so the past ends in 'ed' with one 'e'.",
        "'Happy' ends in 'y', so the adverb ends in 'ily'.",
        "'Believe' has an 'i' before the 'e'.",
        "'Ceiling' has an 'e' before the 'i', because of the 'c'.",
        "'Weird' has an 'e' before the 'i', and it breaks the rule.",
        "'Science' has a silent 'c' after the 's'.",
        "'Muscle' has a 'c' that we don't say.",
        "'Autumn' ends in 'mn', and we only say the 'm'.",
        "'Comb' ends in 'mb', and the 'b' is silent.",
        "'Whale' starts with 'wh'.",
        "'Illegal' starts with 'il', because 'legal' starts with 'l'.",
        "'Impossible' starts with 'im', not 'in'.",
        "'Irregular' has two 'r's after the 'i'.",
        "'Misspell' has two 's's: one from 'mis' and one from 'spell'.",
        "'Disappoint' has one 's' and two 'p's.",
        "'Embarrass' has two 'r's and two 's's.",
        "'Recommend' has one 'c' and two 'm's.",
        "'Committee' has two 'm's, two 't's and two 'e's.",
        "'Mississippi' has four 's's and two 'p's.",
        "'Bookkeeper' has a double 'o', a double 'k' and a double 'e'.",
        "'Calendar' ends in 'ar', not 'er'.",
        "'Grammar' ends in 'ar', not 'er'.",
        "'Doctor' ends in 'or', not 'er'.",
        "'Practice' ends in 'ice' when it's a noun, like 'ice'.",
        "'Stationery' has an 'e' for envelope.",
        "'Desert' has one 's'. 'Dessert' has two, for sweet stuff.",
        "'Loose' has two 'o's, and 'lose' has only one 'o'.",
        "'Lose' has one 'o', not two.",
        "'Later' has one 't', not two 't's.",
        "'Writing' has one 't', although 'written' has two 't's.",
        "'Too' has two 'o's because it means more than enough.",
        "'Off' has two 'f's, and 'of' has one.",
        "'Eight' starts with 'ei', although it sounds like 'ate'.",
        "'Mum' starts and ends with 'm'.",
        "'Mum' starts with 'm' and ends with 'm'.",
        "'Noon' is the same from both sides. It starts with 'n' and ends with 'n'.",
        "'January' starts with 'J', a capital letter, because it's a month.",
        "'French' starts with 'F', not 'f'.",
        "'Water' has two syllables: 'wa' and 'ter'.",
        "'Butter' has a double 't', so we split it between the two 't's.",
        "'Fly' has no 'a', 'e', 'i', 'o' or 'u'. The 'y' is the vowel.",
        "",
    ],
)
def test_what_is_true_or_more_than_we_can_read(why: str) -> None:
    assert not is_wrong_about_letters(why)


def slip(why: str) -> SpotItem:
    lines = ("It was a special ocassion.", "The egg hatched.", "A baby came out.")
    fix = "It was a special occasion."
    return SpotItem(id="i1", ask="Which one is wrong?", lines=lines, wrong=0, fix=fix, why=why)


def test_a_question_with_such_a_reason_is_left_out() -> None:
    wrong, right = (f"The word 'occasion' has two 'c's and {it}." for it in ("two 's's", "one 's'"))
    assert false_reason(slip(wrong), "english") == "letters"
    assert false_reason(slip(right), "english") is None
