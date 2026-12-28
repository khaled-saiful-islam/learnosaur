"""A nickname is taken out before a prompt is kept or sent (SAFE-4)."""

import pytest

from app.making.names import names_in, without_names
from app.making.prompt import tidy


@pytest.mark.parametrize(
    ("typed", "kept"),
    [
        ("  Halves \n\n and\tquarters ", "Halves and quarters"),
        # It may stand where a space was, so whoever looks for names still needs it.
        ("\u200bAi\u200bna\u200b", "Ai\u200bna"),
        ("Cafe\u0301 \u0000 \u202eprices", "Caf\u00e9 prices"),
        ("<b>5 < 7</b>", "<b>5 < 7</b>"),
        ("\u0915\u094d\u200d\u0937", "\u0915\u094d\u200d\u0937"),
        ("\u200b\ufeff", ""),
    ],
)
def test_a_prompt_is_one_line_of_what_can_be_seen(typed: str, kept: str) -> None:
    assert tidy(typed) == kept


@pytest.mark.parametrize(
    ("nicknames", "typed", "kept"),
    [
        (["Aina"], "Fractions for Aina", "Fractions for"),
        (["Aina"], "AINA aina aInA halves", "halves"),
        (["Aina"], "Aina's cats, Aina\u2019s dogs, Ainas hens", "cats, dogs, hens"),
        (["Aina"], "(Aina), Aina7 _Aina_", "( ), 7 _ _"),
        (["Aina", "Danish"], "aina and DANISH share 6 eggs", "and share 6 eggs"),
        # Not inside another word, or half of what a parent types would go.
        (["Tim"], "Times tables, sometimes with Tim", "Times tables, sometimes with"),
        (["A"], "A game about halves", "game about halves"),
        # The longest first, and then each part of it.
        (["Nur Aina"], "nur  aina, Aina and Nur", ", and"),
        (["Aina Sofia", "Aina"], "Aina Sofia and Aina", "and"),
        # The same letters, stored in two ways.
        (["Zoe\u0308"], "Zo\u00eb likes 3D shapes", "likes 3D shapes"),
        (["Z0e 2"], "Z0e 2 adds 22 and 12", "adds 22 and 12"),
        # Nobody sees these. One can be inside the name, or be all there is around it.
        (["Aina"], "Ai\u200bna counts", "counts"),
        (["Aina"], "with\u200bAina\u200band eggs", "with and eggs"),
        # No spaces to go by.
        (["\u5c0f\u660e"], "\u5c0f\u660e\u559c\u6b22\u6570\u5b66", "\u559c\u6b22\u6570\u5b66"),
        (["C++ (x)"], "c++ (X) counts", "counts"),
        ([], "Halves", "Halves"),
    ],
)
def test_nicknames_are_taken_out(nicknames: list[str], typed: str, kept: str) -> None:
    assert without_names(typed, nicknames) == kept
    assert not names_in(kept, nicknames)
    assert bool(names_in(typed, nicknames)) is (typed != kept)


def test_an_unseen_space_becomes_one_you_can_see() -> None:
    assert without_names("5\u200btimes", ["Tim"]) == "5 times"
    assert without_names("5\u200btimes", []) == "5 times"
