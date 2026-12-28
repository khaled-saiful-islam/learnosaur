"""What the voice is given to say.

ILMU's voice knows many languages. A bare "14" comes out in Malay, and "3 × 4" too, so numbers
and signs are always written as English words first (D-23). The screen shows them as they were.
"""

import re
from typing import Any

from app.games.content import GameContent
from app.voice.rules import rules_for

_FIRST_LETTER = re.compile(r"(?:^|(?<=[.!?] ))[a-z]")

# These name things for the screen, so nobody reads them.
_NOT_READ = {"id", "group", "type", "goal"}


def aloud(text: str) -> str:
    """The same text, with numbers and signs as words: "3 × 4" is "three times four"."""
    said = text
    for pattern, words in rules_for(text):
        said = pattern.sub(words, said)
    return " ".join(said.split())


def sentence(text: str) -> str:
    """As the voice gets it. Without the capital and the full stop, "18" sounded like "add in"."""
    said = _FIRST_LETTER.sub(lambda letter: letter[0].upper(), aloud(text))
    return said if said.endswith((".", "!", "?", "…")) else f"{said}."


def words_in(content: GameContent) -> frozenset[str]:
    """Every text of a game that someone could ask to hear."""
    return frozenset(_texts(content.model_dump(mode="json", exclude_none=True)))


def _texts(part: Any) -> list[str]:
    if isinstance(part, str):
        return [part]
    if isinstance(part, list):
        return [text for item in part for text in _texts(item)]
    if isinstance(part, dict):
        return [
            text for name, item in part.items() if name not in _NOT_READ for text in _texts(item)
        ]
    return []
