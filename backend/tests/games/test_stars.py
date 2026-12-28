import pytest

from app.games.stars import stars_for


@pytest.mark.parametrize(
    ("right", "items", "stars"),
    [
        (10, 10, 3),
        (9, 10, 2),
        (6, 10, 2),
        (5, 10, 1),
        (0, 10, 1),
        # 6 in 10 isn't a whole number of items here: 7.2 and 7.8.
        (8, 12, 2),
        (7, 12, 1),
        (8, 13, 2),
        (7, 13, 1),
        # Exactly 6 in 10.
        (9, 15, 2),
        (8, 15, 1),
        (15, 15, 3),
    ],
)
def test_stars(right: int, items: int, stars: int) -> None:
    assert stars_for(right, items) == stars
