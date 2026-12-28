"""The same question twice: the first stays, where it was."""

from app.games.content import Pair, SpotItem
from app.making.drafts import without_doubles


def pair(left: str, right: str, id_: str = "new") -> Pair:
    return Pair(id=id_, left=left, right=right, why="Count.")


HALF, QUARTER = pair("1/2", "50%", "i1"), pair("1/4", "25%", "i2")


def test_each_stays_where_it_was_first() -> None:
    # A second round begins after what we have, so nothing before that may move.
    fifth = pair("1/5", "20%")
    questions = (HALF, QUARTER, fifth, pair("1/2", "50%"))
    assert without_doubles(questions) == (HALF, QUARTER, fifth)


def test_spaces_and_capitals_make_no_difference() -> None:
    assert without_doubles((HALF, pair(" 1/2", "50%"))) == (HALF,)


def test_the_same_slip_among_other_lines() -> None:
    """345 + 678 = 923 was the slip in two of the fifteen, each time with other lines around it."""
    first, again, other = (
        SpotItem(
            id=str(n), goal="3Ni.04", ask="Which one is wrong?", why="Add the ones first.",
            lines=lines, wrong=wrong, fix=fix,
        )
        for n, (lines, wrong, fix) in enumerate(
            [
                (["345 + 678 = 923", "123 + 456 = 579"], 0, "345 + 678 = 1023"),
                (["234 + 456 = 690", "345 + 678 = 913"], 1, "345 + 678 =  1023"),
                (["345 + 679 = 924", "123 + 456 = 579"], 0, "345 + 679 = 1024"),
            ]
        )
    )  # fmt: skip
    assert without_doubles((first, again, other)) == (first, other)
