"""What a parent typed, made safe to keep and to send (SAFE-4)."""

import unicodedata

# Room for a whole idea: a story, what to practise, the traps, and how it gets harder (D-33).
MOST_LETTERS = 600
# They show nothing, but Hindi and some pictures need them.
_JOINERS = {"\u200c", "\u200d"}
# This one can stand for a space, also right before a name. `without_names` still needs to see it.
UNSEEN_SPACE = "\u200b"


def tidy(text: str) -> str:
    """One line, without anything nobody can see. That could hide a name, or upset the database."""
    seen = (_shown(letter) for letter in unicodedata.normalize("NFC", text))
    return " ".join("".join(seen).split()).strip(UNSEEN_SPACE)


def _shown(letter: str) -> str:
    kind = unicodedata.category(letter)
    if kind == "Cc":  # Such as a new line
        return " "
    return "" if kind.startswith("C") and letter not in {*_JOINERS, UNSEEN_SPACE} else letter
