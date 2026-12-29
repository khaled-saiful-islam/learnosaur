"""What makes every idea another one: a place, a helper and a turn in the story (MAKE-3)."""

from uuid import uuid4

import pytest

from app.making.ideas.good import why_not
from app.making.ideas.sparks import HELPERS, SETTINGS, TWISTS, Sparks
from app.making.names import names_in
from tests.conftest import Clock
from tests.making.ideas.wishes import dice, wish


def test_there_are_enough_that_no_two_look_alike() -> None:
    assert len(set(SETTINGS)) == len(SETTINGS) >= 40
    assert len(set(TWISTS)) == len(TWISTS) >= 10
    assert len(set(HELPERS)) == len(HELPERS) >= 12


@pytest.mark.parametrize("setting", SETTINGS)
def test_each_place_could_be_in_a_game(setting: str) -> None:
    """Not a word in it that we'd refuse from AI, for the youngest child too"""
    assert setting.endswith(".")
    assert setting.count(".") == 1
    assert len(setting) <= 90
    rest = "Practise the times tables. Build in two slips, and go from easy to hard, step by step."
    assert why_not(f"{setting} {rest}", wish(year=1), ()) is None


@pytest.mark.parametrize("twist", TWISTS)
def test_each_turn_names_the_helper_and_calls_nobody_he_or_she(twist: str) -> None:
    said = twist.format(helper="Pip")
    assert "Pip" in said
    assert not {"he", "she", "his", "her", "him"} & set(said.lower().replace(",", "").split())
    assert len(said) <= 95


def test_a_family_gets_another_place_each_time() -> None:
    sparks, family = Sparks(dice(3)), uuid4()
    places = [sparks.next_for(family, ()).setting for _ in range(60)]
    for start in range(len(places) - 12):
        assert len(set(places[start : start + 12])) == 12


def test_two_families_dont_share_a_line() -> None:
    sparks = Sparks(dice(3))
    first = [sparks.next_for(uuid4(), ()).setting for _ in range(20)]
    assert len(set(first)) > 10


def test_a_helper_never_has_the_name_of_their_child() -> None:
    sparks, family = Sparks(dice(3)), uuid4()
    children = ["Pip", f"{HELPERS[1]} the Baker"]
    for _ in range(200):
        spark = sparks.next_for(family, children)
        assert not names_in(f"{spark.setting} {spark.twist} {spark.helper}", children)


def test_a_family_with_every_name_still_gets_one() -> None:
    assert Sparks(dice(3)).next_for(uuid4(), HELPERS).helper


def test_nothing_is_kept_about_a_family_for_long(clock: Clock) -> None:
    sparks = Sparks(dice(3))
    for _ in range(5):
        sparks.next_for(uuid4(), ())
    assert len(sparks) == 5
    clock.move(hours=25)
    sparks.next_for(uuid4(), ())
    assert len(sparks) == 1
