"""A question that's read aloud may not say its own answer (GAME-7).

"Which word is 12?" is heard as "Which word is twelve?". Then "this" is said for the number: the
child still sees it.
"""

import re
from collections.abc import Mapping
from typing import Any

from app.voice.words import aloud

_NUMBER = re.compile(r"\d+(?:[.,/:]\d+)*")
_THIS = "this"
# "Which one is ..." has nothing to do with the number.
_ALSO_A_WORD = {"one"}
_SUM = re.compile(
    r"[-−+×÷=<>%£$€°]|\b(?:plus|minus|take away|subtract|add(?:ed)?|times|multipl\w+|divided"
    r"|shared|lots|groups|and|more|less|fewer|double|half|quarters?)\b",
    re.IGNORECASE,
)


def instead_of_the_answer(ask: str, right: str) -> str | None:
    """What to read aloud. None if the question can be read as it is."""
    said = _heard(right)
    if _is_in(right.casefold(), ask.casefold()):  # Then it's on the screen as well.
        return None
    numbers = list(_NUMBER.finditer(ask))
    if len(numbers) == 1 and _heard(numbers[0][0]) == said and _is_all_there_is(ask, numbers[0]):
        return _with_this(ask, numbers[0])
    if not numbers and _NUMBER.fullmatch(right) and said not in _ALSO_A_WORD:
        spelled = re.escape(said).replace(r"\ ", r"[\s-]")
        word = re.search(rf"\b{spelled}\b(?! and\b)", ask, re.IGNORECASE)
        return _with_this(ask, word) if word and _is_all_there_is(ask, word) else None
    return None


def said_of(question: Mapping[str, Any]) -> str | None:
    """The same, for a question as a screen sends it. It may still have mistakes in it."""
    ask, choices, answer = (question.get(it) for it in ("ask", "choices", "answer"))
    if not isinstance(ask, str) or not isinstance(choices, list) or type(answer) is not int:
        return None
    right = choices[answer] if 0 <= answer < len(choices) else None
    return instead_of_the_answer(ask, right) if isinstance(right, str) and right.strip() else None


def _heard(text: str) -> str:
    return aloud(text).casefold().replace("-", " ").strip(" .")


def _is_in(part: str, text: str) -> bool:
    return re.search(rf"(?<!\w){re.escape(part)}(?!\w)", text) is not None


def _is_all_there_is(ask: str, number: re.Match[str]) -> bool:
    """Not a part of a sum, such as "12 − 0" or "ten take away zero"."""
    around = ask[: number.start()] + ask[number.end() :]
    return not _SUM.search(around)


def _with_this(ask: str, found: re.Match[str]) -> str:
    return ask[: found.start()] + _THIS + ask[found.end() :]
