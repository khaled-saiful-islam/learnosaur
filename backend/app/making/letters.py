"""Letters that stand for a number, and look like one on the screen: "l + 32" (GAME-4)."""

import re

from app.games.content import Question, texts_of

_SIGN = r"[-\u2212+×÷=<>]"
# "3 l", "? l" and "How many l" are litres, and so is "ml".
_LETTER = r"(?<![\w.,/'])(?<![\d?½¼¾] )(?<!many )(?<!much )[lO]\b"
_LOOKS_LIKE_A_NUMBER = re.compile(rf"{_LETTER} ?{_SIGN}|{_SIGN} ?{_LETTER}")


def has_a_letter_like_a_number(question: Question) -> bool:
    return any(_LOOKS_LIKE_A_NUMBER.search(it) for it in texts_of(question))
