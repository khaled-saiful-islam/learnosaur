"""A child's name never reaches AI or the database, however it's typed (SAFE-4)."""

import pytest

from app.making.names import names_in, without_names


@pytest.mark.parametrize(
    ("nickname", "typed", "kept"),
    [
        # Accents and capitals don't count.
        ("Zoë", "Sums for Zoe", "Sums for"),
        ("Zoe", "Sums for ZOË and Zo\u0065\u0308", "Sums for and"),
        ("Søren", "soren, SØREN", ","),
        ("Łucja", "Lucja", ""),
        ("Aina", "\uff21\uff29\uff2e\uff21 and \U0001d400\U0001d422\U0001d427\U0001d41a", "and"),
        ("محمد", "مُحَمَّد يلعب", "يلعب"),
        # Each part of it, whatever stands between them.
        ("Nur-Aina", "Aina, nur aina, NurAina, Nur_Aina's", ", , ,"),
        ("Nur Aina", "Nur-Aina adds, Aina takes away", "adds, takes away"),
        ("Ma'aruf", "Maaruf, Ma\u2019aruf", ","),
        ("J.J.", "JJ and J. J. and Jo", "and . and Jo"),
        # What isn't a letter doesn't belong to it.
        ("Aina!", "Sums for Aina", "Sums for"),
        ("Aina2", "Aina and Aina2 and 2", "and and 2"),
        ("⭐Aina⭐", "Aina ⭐Aina⭐ ⭐", "⭐"),
        ("❤️Aina", "Aina ❤️", "❤️"),
        ("Aina", "Aina™ #Aina Aina❤️", "™ # ❤️"),
        # Chinese is written without spaces, also around a name in our letters.
        ("Aina", "帮Aina练习分数", "帮 练习分数"),
        ("王 小明", "小明喜欢数学", "喜欢数学"),
        # A vowel in Hindi and a letter in Korean are more than an accent.
        ("कि", "काम कि", "काम"),
        ("지우", "지우 지운다", "지운다"),
        ("अमित", "अमित के लिए", "के लिए"),
    ],
)
def test_a_name_is_found_however_it_is_typed(nickname: str, typed: str, kept: str) -> None:
    assert without_names(typed, [nickname]) == kept
    assert names_in(typed, [nickname])
    assert not names_in(kept, [nickname])


@pytest.mark.parametrize(
    ("nickname", "typed"),
    [
        ("Al", "Also equal: metal and alloy"),
        ("Sam", "The same sample, samba"),
        ("Tim", "Times tables, sometimes"),
        # Without its vowel and its tone, the first word would be this child's name.
        ("กุ้ง", "กงล้อ 3 วง"),
        # With an s behind it, it would be another word.
        ("Thi", "Is this a half?"),
        ("Ha", "She has 3 eggs"),
        ("Wa", "It was 10"),
        # What everybody says is no name by itself.
        ("The Boss", "A half of the cake"),
        ("Number One", "Number bonds to one"),
        ("Ali bin Abu", "Put it in the bin"),
        ("Miss A", "A game about halves"),
        # Not even we can see a name in these.
        ("7", "The 7 times table"),
        ("⭐", "⭐ + ⭐ = 8"),
    ],
)
def test_what_is_not_a_name_stays(nickname: str, typed: str) -> None:
    assert without_names(typed, [nickname]) == typed
    assert not names_in(typed, [nickname])


@pytest.mark.parametrize(
    ("nickname", "typed", "kept"),
    [
        ("Al", "Al's sums", "sums"),
        ("Sam", "Sams sums", "sums"),
        ("Thi", "Thi's sums", "sums"),
        ("The Boss", "Sums for the boss, Boss", "Sums for ,"),
        # The whole nickname always goes. The parent sees a gap, and AI no name.
        ("One", "One half", "half"),
        ("Rose", "A rose and two roses", "A and two"),
    ],
)
def test_a_short_name_or_an_ordinary_word(nickname: str, typed: str, kept: str) -> None:
    assert without_names(typed, [nickname]) == kept


def test_which_names() -> None:
    nicknames = ["Rose", "Nur-Aina"]
    assert names_in("A rose for AINA's sister", nicknames) == {"rose", "AINA"}
    assert names_in("A flower", nicknames) == set()
    assert names_in("A rose", []) == set()


@pytest.mark.parametrize(
    ("nickname", "text", "written"),
    [
        # Another word, or other capitals, is something else than the name itself.
        ("Rose", "Roses, a rose, roses and Rose", {"Roses", "rose", "roses", "Rose"}),
        ("Rose", "Rose's, ROSE\u2019s and Rose", {"Rose", "ROSE"}),
        ("Zoë", "Zoe, zoë", {"Zoe", "zoë"}),
        # Each part of it, whatever stands between them.
        ("Nur-Aina", "Nur Aina, aina, nurAina", {"Nur", "Aina", "aina", "nurAina"}),
        ("Aina", "帮Aina练习分数", {"Aina"}),
        ("王 小明", "小明喜欢数学", {"小明"}),
        # "The" says nothing, also at the start of a sentence.
        ("The Boss", "The boss. Ask the Boss", {"boss", "Boss"}),
        ("Number One", "Number One", {"Number", "One"}),
        ("One", "One and one", {"One", "one"}),
    ],
)
def test_a_name_as_it_is_written(nickname: str, text: str, written: set[str]) -> None:
    assert names_in(text, [nickname]) == written
