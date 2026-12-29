"""Which kinds of game each subject offers (D-30). To change one, change its line here.

It's only about new games. One that's there already can still be played, shared and changed, and a
trial can ask for any kind (`trial.py`).
"""

import re

from app.games.samples import Level
from app.making.checkers import is_about_facts
from app.making.parts import GameType
from app.values import Subject

# At least two each: if one doesn't work out, there has to be another. In the order of `GameType`.
KINDS: dict[Subject, tuple[GameType, ...]] = {
    "maths": ("sort", "match", "order", "spot", "quick"),
    "english": ("sort", "match", "order", "spot", "quick"),
    # Nearly every "wrong" fact has an exception, so our checkers refuse nearly every slip.
    "science": ("sort", "match", "order", "quick"),
    # A step whose IF never comes true is useless, not wrong. A child would learn that it's wrong.
    "computing": ("sort", "match", "order", "quick"),
    "humanities": ("sort", "match", "order", "quick"),
}

# Which nest something goes into has only two or three reasons, and a pair of facts is mostly a word
# and what it means. A child who knows those knows the whole game.
_ONLY_EASY: dict[GameType, re.Pattern[str]] = {
    "sort": re.compile(r"\b(?:sort|sorting|nests?|groups?)\b", re.IGNORECASE),
    "match": re.compile(r"\b(?:match|matching|pairs?)\b", re.IGNORECASE),
}


def kinds_for(subject: Subject, level: Level, prompt: str = "") -> tuple[GameType, ...]:
    """What we pick from if the parent hasn't chosen a kind of game (MAKE-4).

    Whoever asks for one in their own words still gets it.
    """
    every = KINDS[subject]
    if level == "easy" or not is_about_facts(subject):
        return every
    left_out = {it for it, asks in _ONLY_EASY.items() if not asks.search(prompt)}
    others = tuple(it for it in every if it not in left_out)
    return others if len(others) > 1 else every
