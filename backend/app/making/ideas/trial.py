"""Ideas for `app/making/trial.py`: each for another year and level, so a few show them all."""

from collections import Counter
from collections.abc import Mapping, Sequence
from random import SystemRandom
from typing import Any, get_args
from uuid import UUID

from app.games.samples import Level
from app.making.ideas.sparks import Sparks
from app.making.ideas.think import IdeaThinker
from app.making.ideas.written import write_idea
from app.making.ilmu import Ask
from app.making.kinds import kinds_for
from app.making.parts import Goal, IdeaWish
from app.values import Subject

_LEVELS: tuple[Level, ...] = get_args(Level)
# Most parents pick one goal or none.
_HOW_MANY_GOALS = (1, 1, 1, 2, 3)
_NOBODY = UUID(int=0)
_rng = SystemRandom()
_sparks = Sparks(_rng)


def a_wish(subject: Subject, goals_of: Mapping[int, tuple[Goal, ...]], number: int) -> IdeaWish:
    years = sorted(goals_of)
    year = years[number % len(years)]
    # One further each time all years had one, so each year gets each level.
    level = _LEVELS[(number % len(years) + number // len(years)) % len(_LEVELS)]
    how_many = min(_rng.choice(_HOW_MANY_GOALS), len(goals_of[year]))
    goals = tuple(_rng.sample(goals_of[year], how_many))
    return IdeaWish(
        year, subject, level, goals, kinds_for(subject, level), _sparks.next_for(_NOBODY, ())
    )


async def one_idea(wish: IdeaWish, ask: Ask, writer: str) -> dict[str, Any]:
    thought = await IdeaThinker(ask, model=writer)(wish, ())
    idea = thought.idea or write_idea(wish, _rng)
    spark = wish.spark
    return {
        "year": wish.year,
        "level": wish.level,
        "goals": [it.words for it in wish.goals],
        "spark": {"place": spark.setting, "helper": spark.helper, "twist": spark.twist},
        "by": "ai" if thought.idea else "code",
        "idea": idea,
        "letters": len(idea),
        "tokens": thought.used.tokens,
        "refused": [list(it) for it in thought.refused],
    }


def all_of(ideas: Sequence[dict[str, Any]]) -> dict[str, Any]:
    tokens = sum(it["tokens"] for it in ideas)
    return {
        "ideas": len(ideas),
        "by": dict(Counter(it["by"] for it in ideas)),
        "tokens": tokens,
        "tokens each": round(tokens / len(ideas)),
        "seconds at most": max(it["seconds"] for it in ideas),
    }
