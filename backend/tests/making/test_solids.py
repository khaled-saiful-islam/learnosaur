"""How many corners a pyramid has depends on its base (GAME-4)."""

import pytest

from app.games.content import Group, OrderItem, Pair, Question, QuickItem, SortItem, SpotItem
from app.making.by_code import cannot_be_known
from app.making.drafts import Draft
from app.values import Subject

WHY = "Look."


def is_unclear(question: Question, *nests: str, subject: Subject = "maths") -> bool:
    groups = tuple(Group(id=f"g{n}", label=it) for n, it in enumerate(nests, 1))
    kind = {QuickItem: "quick", SortItem: "sort", Pair: "match", OrderItem: "order"}
    draft = Draft(kind.get(type(question), "spot"), "Shapes", groups, (question,), subject)  # type: ignore[arg-type]
    return cannot_be_known(question, draft) == "base"


def quick(ask: str, *choices: str) -> QuickItem:
    return QuickItem(id="i1", ask=ask, choices=choices or ("5", "6"), answer=0, why=WHY)


@pytest.mark.parametrize(
    ("ask", "choices"),
    [
        # A real one, in a game QA made. With a square base it has 5, with a triangle 4.
        ("How many corners does a pyramid have?", ()),
        ("How many edges does a prism have?", ()),
        ("How many edges does the pyramid have?", ()),
        ("What is the number of faces of a pyramid?", ()),
        ("How many flat faces do 2 prisms have?", ()),
        ("Which solid shape has 5 faces?", ("pyramid", "cube")),
        ("Which solid shape has five faces?", ("Cube", "Pyramid")),
        ("Which one has the most corners?", ("a prism", "a cube", "a cone")),
        ("Which has as many corners as a square pyramid?", ("a pyramid", "a cube")),
        ("Which is true?", ("A pyramid has 5 corners", "A cube has 5 corners")),
    ],
)
def test_without_its_base_nobody_can_count(ask: str, choices: tuple[str, ...]) -> None:
    assert is_unclear(quick(ask, *choices))
    assert is_unclear(quick(ask, *choices), subject="science")


@pytest.mark.parametrize(
    ("ask", "choices"),
    [
        ("How many corners does a square pyramid have?", ()),
        ("How many edges does a triangular prism have?", ()),
        ("How many faces does a square-based pyramid have?", ()),
        ("How many faces does a triangle based pyramid have?", ()),
        ("How many corners does a pyramid with a square base have?", ()),
        ("A pyramid stands on a hexagon. How many faces does it have?", ()),
        ("The base of a pyramid is a square. How many edges does it have?", ()),
        ("A square pyramid has 5 faces. How many corners has the pyramid?", ()),
        ("Which solid shape has 5 faces?", ("square pyramid", "cube")),
        ("How many corners does a cube have?", ()),
        # These are so for each of them.
        ("Which shape has a point at the top?", ("pyramid", "cube")),
        ("Is a pyramid flat or solid?", ("solid", "flat")),
        ("Which shape has only flat faces?", ("prism", "ball")),
        ("Which shape has no corners?", ("ball", "pyramid")),
        # None has a curved face, or so few of anything.
        ("Which shape has 1 curved face?", ("cone", "pyramid")),
        ("Which shape has 2 flat faces?", ("cylinder", "prism")),
    ],
)
def test_what_a_child_can_know(ask: str, choices: tuple[str, ...]) -> None:
    assert not is_unclear(quick(ask, *choices))


def test_in_the_other_games() -> None:
    egg = SortItem(id="i1", text="pyramid", group="g1", why=WHY)
    assert is_unclear(egg, "5 corners", "8 corners")
    assert not is_unclear(egg, "Flat", "Solid")
    assert is_unclear(Pair(id="i1", left="pyramid", right="5 faces", why=WHY))
    assert not is_unclear(Pair(id="i1", left="square pyramid", right="5 faces", why=WHY))
    cards = ("ball", "pyramid", "cube")
    assert is_unclear(OrderItem(id="i1", ask="Fewest faces first", cards=cards, why=WHY))
    assert not is_unclear(OrderItem(id="i1", ask="In alphabetical order", cards=cards, why=WHY))


def test_only_the_line_about_it_counts() -> None:
    lines = ["A cube has 8 corners", "A pyramid has a point", "A cube has 5 faces"]
    slip = {"id": "i1", "ask": "Which one is wrong?", "wrong": 2, "why": WHY}
    fix = "A cube has 6 faces"
    assert not is_unclear(SpotItem(**slip, lines=tuple(lines), fix=fix))
    lines[1] = "A pyramid has 8 edges"
    assert is_unclear(SpotItem(**slip, lines=tuple(lines), fix=fix))
    assert is_unclear(SpotItem(**slip, lines=(lines[0], "x", "y"), fix="A prism has 9 edges"))
