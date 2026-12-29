"""Asks AI for an idea, and again if it isn't good (MAKE-3, D-33)."""

import json
import logging
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from functools import cache
from hashlib import sha256
from pathlib import Path
from time import monotonic
from typing import Any

from app.games.samples import Level
from app.making.ideas.good import why_not
from app.making.ideas.slips import slips_for
from app.making.ideas.voices import Voice, a_voice
from app.making.ilmu import Ask, NoAnswerError
from app.making.make import WRITER
from app.making.parts import GameType, IdeaWish, Thought, Used
from app.making.prompt import tidy
from app.making.prompts import about_child, only_for
from app.values import Subject

logger = logging.getLogger(__name__)

# A parent waits for this with the page open. A try takes one or two seconds, and few need two.
_MOST_TRIES = 3
_SECONDS_IN_ALL = 14.0
_SECONDS_FOR_ONE = 9.0
_TOO_LATE_FOR_ANOTHER = 3.0
_MOST_TOKENS = 350

_PARTS = ("story", "practise", "mistakes", "harder")
_LEVELS: dict[Level, str] = {
    "easy": "Easy: for a child who finds this hard. The friendliest examples, one step at a time. "
    "It ends with what most children of this year can do, and no harder.",
    "medium": "Medium: what most children of this year can do. The usual examples.",
    "advanced": "Advanced: the harder side of this year. Two steps, or working backwards.",
}
_KINDS: dict[GameType, str] = {
    "sort": "sorting into 2 to 4 groups",
    "match": "matching pairs",
    "order": "putting things in order",
    "spot": "finding the line with a mistake",
    "quick": "choosing the right answer out of three",
}


@dataclass(frozen=True)
class WhatWeAsk:
    system: str
    version: str
    most_tokens: int = _MOST_TOKENS

    @staticmethod
    def about(wish: IdeaWish, voice: Voice) -> dict[str, Any]:
        """Everything that AI hears. The year is all there is about the child (SAFE-4)."""
        spark = wish.spark
        return about_child(wish.year, wish.subject) | {
            "level": _LEVELS[wish.level],
            "goals": [it.words for it in wish.goals],
            "kinds": [_KINDS[it] for it in wish.kinds],
            "spark": {"place": spark.setting, "helper": spark.helper, "twist": spark.twist},
            "usual_mistakes": _usual_mistakes(wish),
            "say_it_like": {
                "practise": voice.practise,
                "mistakes": voice.mistakes.format(helper=spark.helper),
                "harder": voice.harder,
            },
        }


def _usual_mistakes(wish: IdeaWish) -> list[str]:
    """Left to itself, AI also names slips that have nothing to do with the goal."""
    each = (it for goal in wish.goals for it in slips_for(wish.subject, goal.words))
    return list(dict.fromkeys(each))


@cache
def what_we_ask(subject: Subject) -> WhatWeAsk:
    """Not in `prompts/`: a game's version would change with it, and it makes no games."""
    text = (Path(__file__).parent / "idea.md").read_text()
    system = only_for(subject, text, "idea.md")
    return WhatWeAsk(system, sha256(system.encode()).hexdigest()[:12])


class IdeaThinker:
    """Safe to use for several parents at once."""

    def __init__(
        self,
        ask: Ask,
        *,
        model: str = WRITER,
        clock: Callable[[], float] = monotonic,
        voice: Callable[[], Voice] = a_voice,
    ) -> None:
        self._ask = ask
        self._model = model
        self._clock = clock
        self._voice = voice

    async def __call__(self, wish: IdeaWish, nicknames: Sequence[str]) -> Thought:
        asked = what_we_ask(wish.subject)
        voice, start, tokens = self._voice(), self._clock(), 0
        about = asked.about(wish, voice)
        refused: tuple[tuple[str, str], ...] = ()

        def thought(idea: str | None) -> Thought:
            return Thought(idea, Used((self._model,), asked.version, tokens), refused)

        for _ in range(_MOST_TRIES):
            left = _SECONDS_IN_ALL - (self._clock() - start)
            if left < _TOO_LATE_FOR_ANOTHER:
                break
            try:
                answer = await self._ask(
                    self._model,
                    asked.system,
                    json.dumps(about, ensure_ascii=False),
                    most_tokens=asked.most_tokens,
                    patience=min(_SECONDS_FOR_ONE, left),
                )
            except NoAnswerError as error:
                logger.warning("No idea from AI: %s", error)
                tokens += error.tokens
                break
            tokens += answer.tokens
            idea = _as_one_text(answer.said, voice.order)
            why = _what_is_missing(answer.said) or why_not(idea, wish, nicknames)
            if why is None:
                return thought(idea)
            logger.info("An idea from AI wasn't good enough: %s", why)
            refused = (*refused, (why, idea))
            about = about | {"last_time": ". ".join(it for it, _ in refused)}
        return thought(None)


def _what_is_missing(said: dict[str, Any]) -> str | None:
    missing = [it for it in _PARTS if not isinstance(said.get(it), str) or not said[it].strip()]
    return f"it had no text for {' and '.join(f'`{it}`' for it in missing)}" if missing else None


def _as_one_text(said: dict[str, Any], order: Sequence[str]) -> str:
    parts = [tidy(it) for name in order if isinstance(it := said.get(name), str)]
    return " ".join(it if it.endswith((".", "!", "?")) else f"{it}." for it in parts if it)
