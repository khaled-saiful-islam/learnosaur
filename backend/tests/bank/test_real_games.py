"""The games we ship, read as a clever child would: can they be won without knowing anything?"""

from collections import Counter
from fractions import Fraction

import pytest

from app.bank.load import GAMES, read_folder

QUICK = {
    name: file.content.items
    for name, file in read_folder(GAMES).items()
    if file.content.type == "quick" and not file.retired
}


def value(choice: str) -> Fraction | None:
    try:
        return Fraction(choice.replace("−", "-").strip("£%°"))
    except ValueError:
        return None


@pytest.mark.parametrize("name", QUICK)
def test_the_right_number_is_not_always_the_middle_or_the_biggest(name: str) -> None:
    places: Counter[int] = Counter()
    for item in QUICK[name]:
        values = [value(choice) for choice in item.choices]
        numbers = sorted(it for it in values if it is not None)
        right = values[item.answer]
        if right is not None and len(numbers) == len(values):
            places[numbers.index(right)] += 1
    # Two of three stars is the most that anyone can get by always tapping the same place.
    assert max(places.values(), default=0) <= len(QUICK[name]) * 2 / 3
