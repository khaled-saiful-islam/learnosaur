"""How an idea is put into words, so no two sound alike (MAKE-3, D-33)."""

import re

from app.making.ideas.voices import HARDER, MISTAKES, ORDERS, PRACTISE, a_voice

PARTS = {"story", "practise", "mistakes", "harder"}


def test_the_words_change_as_well_as_the_story() -> None:
    """The owner: "it is not dynamic meaning, text is more like fixed"."""
    seen = {a_voice() for _ in range(300)}
    assert len(seen) > 200
    for shapes in (PRACTISE, MISTAKES, HARDER):
        assert len(shapes) >= 8
        # No two begin alike. That's what a parent sees first.
        assert len({" ".join(it.split()[:2]) for it in shapes}) == len(shapes)


def test_every_shape_leaves_the_content_to_ai() -> None:
    for shape in (*PRACTISE, *MISTAKES, *HARDER):
        assert "…" in shape
        assert shape.endswith(".")
        assert not re.search(r"[0-9?=<>]|\b(?:he|she|his|her)\b", shape)
        assert set(re.findall(r"\{(\w+)\}", shape)) <= {"helper"}


def test_every_order_has_each_part_once_and_begins_with_the_story() -> None:
    for order in ORDERS:
        assert set(order) == PARTS
        assert len(order) == len(PARTS)
        assert order[0] == "story"
