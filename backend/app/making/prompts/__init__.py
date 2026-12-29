"""What we ask the AI, in files that anyone can read and change. Run the trial after each change.

A line that isn't for every subject starts with the ones it's for: "- [english, computing] Capital
letters count." A paragraph can start with them too. Nobody else gets that line, and the AI never
sees the tag. A mistake in one stops the app when it starts.
"""

import re
from collections.abc import Callable, Coroutine
from dataclasses import dataclass
from hashlib import sha256
from pathlib import Path
from typing import Any, get_args

from app.making.ilmu import Answer
from app.making.parts import GameType
from app.values import Subject

type Asker = Callable[[str, dict[str, Any]], Coroutine[Any, Any, Answer]]

SUBJECTS: dict[Subject, str] = {
    "maths": "Maths",
    "english": "English",
    "science": "Science",
    "computing": "Computing",
    "humanities": "Humanities",
}
# Not `["B"]`, which is what an answer looks like
_TAG = re.compile(r'(?P<bullet>- )?\[(?P<subjects>[^]["]*)\]\s*')
_LOOKS_LIKE_A_TAG = re.compile(rf"\[\s*(?:{'|'.join(SUBJECTS)})\b[^]]*\]", re.IGNORECASE)
_NEW_PART = re.compile(r"\s*$|- |#")


class PromptError(Exception):
    """A tag that nobody can use. The message says where it is."""


@dataclass(frozen=True)
class Prompts:
    """All we ask about one subject"""

    read: str
    write: str
    solve: str
    reasons: str
    kinds: dict[GameType, str]
    version: str
    """Kept with each game. Every change to what this subject gets gives another one."""


def prompts_for(subject: Subject) -> Prompts:
    return _PROMPTS[subject]


def about_child(year: int, subject: Subject) -> dict[str, Any]:
    """All that an AI ever hears about the child (SAFE-4)."""
    return {"year": year, "age": f"{year + 4} to {year + 5}", "subject": SUBJECTS[subject]}


def read_prompts(folder: Path) -> dict[Subject, Prompts]:
    files = {it.stem: it.read_text() for it in sorted(folder.glob("*.md"))}
    return {subject: _prompts(subject, files) for subject in SUBJECTS}


def _prompts(subject: Subject, files: dict[str, str]) -> Prompts:
    texts = {name: only_for(subject, text, f"{name}.md") for name, text in files.items()}
    return Prompts(
        read=texts["read"],
        write=texts["write"],
        solve=texts["solve"],
        reasons=texts["reasons"],
        kinds={name: texts[name] for name in get_args(GameType)},
        version=sha256("\n".join(texts.values()).encode()).hexdigest()[:12],
    )


def only_for(subject: Subject, text: str, name: str = "a prompt") -> str:
    """The text without the lines for other subjects, as if they'd never been there.

    What follows a line directly goes with it, up to an empty line, a heading or the next bullet.
    """
    kept: list[str] = []
    is_ours, left_out = True, False
    for number, line in enumerate(text.split("\n"), 1):
        words, tag = line, _TAG.match(line)
        if tag:
            is_ours = subject in _named(tag["subjects"], f"{name}, line {number}")
            words = (tag["bullet"] or "") + line[tag.end() :]
        elif _NEW_PART.match(line):
            is_ours = True
        if _LOOKS_LIKE_A_TAG.search(words):
            raise PromptError(f"{name}, line {number}: a tag has to come first in its line.")
        # It stood between two empty lines, and one of them is enough.
        is_too_empty = left_out and not words.strip() and (not kept or not kept[-1].strip())
        if is_ours and not is_too_empty:
            kept.append(words)
        left_out = not is_ours
    return "\n".join(kept)


def _named(tag: str, where: str) -> set[str]:
    subjects = {it.strip() for it in tag.split(",")}
    if unknown := subjects - SUBJECTS.keys():
        raise PromptError(f"{where}: there's no subject '{min(unknown)}'.")
    return subjects


_PROMPTS = read_prompts(Path(__file__).parent)
