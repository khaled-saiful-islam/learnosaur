"""What we ask the AI, in files that anyone can read and change. Run the trial after each change."""

from collections.abc import Awaitable, Callable
from hashlib import sha256
from pathlib import Path
from typing import Any, get_args

from app.making.ilmu import Answer
from app.making.parts import GameType
from app.values import Subject

type Asker = Callable[[str, dict[str, Any]], Awaitable[Answer]]

_FILES = {it.stem: it.read_text() for it in sorted(Path(__file__).parent.glob("*.md"))}

READ, WRITE = _FILES["read"], _FILES["write"]
SOLVE, REASONS = _FILES["solve"], _FILES["reasons"]
KINDS: dict[GameType, str] = {name: _FILES[name] for name in get_args(GameType)}

SUBJECTS: dict[Subject, str] = {
    "maths": "Maths",
    "english": "English",
    "science": "Science",
    "computing": "Computing",
    "humanities": "Humanities",
}

# Kept with each game. Every change to a prompt gives another one.
VERSION = sha256("\n".join(_FILES.values()).encode()).hexdigest()[:12]


def about_child(year: int, subject: Subject) -> dict[str, Any]:
    """All that an AI ever hears about the child (SAFE-4)."""
    return {"year": year, "age": f"{year + 4} to {year + 5}", "subject": SUBJECTS[subject]}
