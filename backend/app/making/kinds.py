"""Which kinds of game each subject offers (D-30). To change one, change its line here.

It's only about new games. One that's there already can still be played, shared and changed, and a
trial can ask for any kind (`trial.py`).
"""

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
