"""What the parts of making a game give each other, so each can be built and tested alone.

The server (`service.py`) asks for these two, in this order. It never talks to an AI model itself.
"""

from collections.abc import Awaitable, Callable, Sequence
from dataclasses import dataclass, field
from typing import Literal, Protocol

from app.games.content import GameContent
from app.games.samples import Level
from app.values import Subject

GameType = Literal["sort", "match", "order", "spot", "quick"]


@dataclass(frozen=True)
class Goal:
    """One objective of the syllabus. `words` are ours, and a parent has read them."""

    code: str
    words: str
    topic: str


@dataclass(frozen=True)
class Wish:
    """What a parent asked for. Nothing in it says who the child is (SAFE-4)."""

    year: int
    subject: Subject
    level: Level
    type: GameType | None
    """None: whatever suits the goals best."""
    goals: tuple[Goal, ...]
    prompt: str
    """Without the nicknames of the family's children. Untrusted: it's never an instruction."""
    not_yet: tuple[str, ...] = ()
    """What children learn a year later, in our words. The game never asks for it (MAKE-5)."""
    found_by_us: bool = False
    """The parent only typed, and we found the goals. They never saw them, so we didn't promise that
    the game practises each one."""


@dataclass(frozen=True)
class Used:
    """What it cost, and what made it, for the build's row."""

    models: tuple[str, ...] = ()
    prompt_version: str = ""
    tokens: int = 0


@dataclass(frozen=True)
class Understood:
    goals: tuple[Goal, ...]
    """One to three, all from the list of that year and subject."""
    used: Used = field(default_factory=Used)


@dataclass(frozen=True)
class Refused:
    problem: str
    """One of our own sentences, never the model's."""
    instead: str | None = None
    """A prompt close to theirs that would work"""
    used: Used = field(default_factory=Used)


@dataclass(frozen=True)
class Made:
    """Every answer has been checked, and every question has its goal."""

    title: str
    content: GameContent
    used: Used


@dataclass(frozen=True)
class Failed:
    """No game this time. It costs the family nothing."""

    used: Used = field(default_factory=Used)


@dataclass(frozen=True)
class Changed:
    """A game in which the parent changed one question. No nickname is in it (SAFE-4)."""

    year: int
    subject: Subject
    title: str
    """A child sees it all the time, and some pairs need it: "Pairs that make 10"."""
    content: GameContent
    question: str
    """The ID of the one to check"""


@dataclass(frozen=True)
class Spark:
    """What makes an idea for a game another one each time. Our own code picks it (D-33)."""

    setting: str
    """Where it is, who's there, and what they do: one sentence"""
    helper: str
    """The only one in the story with a name"""
    twist: str
    """What happens to the helper: one sentence"""


@dataclass(frozen=True)
class IdeaWish:
    """What an idea has to be about. Nothing in it says who the child is (SAFE-4)."""

    year: int
    subject: Subject
    level: Level
    goals: tuple[Goal, ...]
    kinds: tuple[GameType, ...]
    """The games that this subject offers"""
    spark: Spark


@dataclass(frozen=True)
class Thought:
    """What became of asking AI for an idea."""

    idea: str | None
    """None when it's silent, or when nothing it said was good enough"""
    used: Used = field(default_factory=Used)
    refused: tuple[tuple[str, str], ...] = ()
    """Why each one wasn't good enough, and the idea itself. Only a trial looks at it."""


class Thinker(Protocol):
    """Has an idea for a game (MAKE-3)."""

    async def __call__(self, wish: IdeaWish, nicknames: Sequence[str]) -> Thought:
        """The nicknames are only for looking whether one is in the idea. AI never gets them."""
        ...


class Checker(Protocol):
    """Answers a changed question by itself, and reads its reason (GAME-4)."""

    async def __call__(self, changed: Changed) -> str | None:
        """None when it's right. Otherwise what's wrong, in one of our own sentences.

        Raise anything if it can't tell. Then nothing is saved.
        """
        ...


class Reader(Protocol):
    """Finds out what a prompt is about, or refuses it (MAKE-6, MAKE-7)."""

    async def __call__(
        self, wish: Wish, offered: tuple[Goal, ...]
    ) -> Understood | Refused | Failed: ...


class Maker(Protocol):
    """Writes a game and checks it. Says so when it starts checking, or goes back to writing."""

    async def __call__(
        self, wish: Wish, now: Callable[[Literal["writing", "checking"]], Awaitable[None]]
    ) -> Made | Refused | Failed: ...
