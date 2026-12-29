"""Code reads simple IFs, so a child can't win by never looking at them (MAKE-4)."""

import pytest

from app.making.ifs import is_if_true


@pytest.mark.parametrize(
    ("question", "is_true"),
    [
        # All of them are real.
        ("Start with 5. IF it is more than 10, add 5. ELSE add 10. What is the number?", False),
        ("Start with 20. IF it ends in a 0, divide by 2. ELSE add 5. What is the number?", True),
        ("Start with 3. IF it is a multiple of 3, add 6. ELSE add 1. What is it?", True),
        ("Start with 18. IF it is an even number, half it. ELSE add 4. What is it?", True),
        ("Start with 4. IF it is less than 5, add 1. ELSE take away 1. What is it?", True),
        ("score = 0, lives = 3. IF score > 10 THEN lives = 4. What is lives?", False),
        ("score = 8, lives = 4. IF score = 8 THEN lives = lives + 1. What is lives?", True),
        ("score = 30, lives = 4. IF score > 20 OR lives = 5 THEN lives = 1. What is lives?", True),
        ("lives = 2, score = 18. IF score is odd THEN lives = lives * 3. What is lives?", False),
        ("Set score to 6. IF score = 6 THEN add 4 ELSE take 1 away. What is score?", True),
        ("Level 2, score 50. IF score > 50 THEN set level to level + 1. What is level?", None),
        ("a = 3, b = 3. IF a > b THEN say yes ELSE say no. What does it say?", False),
        ("x is 5. IF x > 2 AND x < 4 THEN stop. Does it stop?", False),
        ("Start at 5. IF the number is not 5 THEN double it. What is it?", False),
        ("IF it rains THEN take an umbrella. It rains. What do you take?", None),
        ("Start with 4. IF it is big THEN stop. IF it is 4 THEN go. What happens?", None),
        ("Which word starts a choice?", None),
        ("temperature = 2.5. IF temperature < 3 THEN heat. Does it heat?", True),
    ],
)
def test_what_a_simple_if_says(question: str, is_true: bool | None) -> None:
    assert is_if_true(question) is is_true
