"""Stands in for the AI, for tests and for the browser journeys. The real app never loads this.

It makes a sample game of the type that was asked for. A word in the prompt makes it do something
else, so a journey can choose how it goes:

    slow     each step takes 3 seconds, so all of them can be seen
    refuse   refused, with a prompt that would work
    fail     no game this time
    break    an error nobody expected
    hang     never answers
"""

import asyncio
import re
from collections.abc import Awaitable, Callable, Sequence
from typing import Literal

from app.games.content import (
    MOST_QUESTIONS,
    GameContent,
    OrderItem,
    Pair,
    QuickItem,
    SortContent,
    SortItem,
    SpotItem,
    questions,
    with_questions,
)
from app.games.samples import SAMPLES
from app.making.kinds import KINDS
from app.making.parts import (
    Changed,
    Failed,
    Goal,
    IdeaWish,
    Made,
    Refused,
    Thought,
    Understood,
    Used,
    Wish,
)
from app.making.prompt import MOST_LETTERS
from app.making.wiring import Parts
from tests.sums import is_true, value

SLOW_STEP_SECONDS = 3.0
READING = Used(models=("stand-in-reader",), prompt_version="read-0", tokens=10)
MAKING = Used(models=("stand-in-writer", "stand-in-checker"), prompt_version="make-0", tokens=300)
THINKING = Used(models=("stand-in-writer",), prompt_version="think-0", tokens=90)
REFUSED = "We only make games to practise school work, so we can't make this one."
INSTEAD = "Practise counting on from any number."
NOT_RIGHT = "That answer isn't right. Look at it once more."


async def read(wish: Wish, offered: tuple[Goal, ...]) -> Understood | Refused | Failed:
    await _take_time(wish)
    if "refuse" in _words(wish):
        return Refused(problem=REFUSED, instead=INSTEAD, used=READING)
    return Understood(goals=wish.goals or offered[:1], used=READING)


async def make(
    wish: Wish, now: Callable[[Literal["writing", "checking"]], Awaitable[None]]
) -> Made | Refused | Failed:
    await now("writing")
    await _take_time(wish)
    if "break" in _words(wish):
        raise RuntimeError(f"Nobody expected this: {wish.prompt}")
    if "fail" in _words(wish):
        return Failed(used=MAKING)
    await now("checking")
    await _take_time(wish)
    title, content = sample_for(wish)
    return Made(title=title, content=content, used=MAKING)


async def check(changed: Changed) -> str | None:
    """Works out the sums in our samples. What it can't read is right, unless it says "wrong"."""
    question = next(it for it in questions(changed.content) if it.id == changed.question)
    try:
        right = _is_right(question, changed.content)
    except (AssertionError, ValueError):
        right = "wrong" not in question.model_dump_json().replace('"wrong":', "").lower()
    return None if right else NOT_RIGHT


async def think(wish: IdeaWish, nicknames: Sequence[str]) -> Thought:
    """Another idea each time, because the spark is another one."""
    spark, goals = wish.spark, "; ".join(it.words for it in wish.goals)
    text = f"{spark.setting} {spark.twist} Practise this: {goals}. Start with the easiest ones."
    return Thought(text[:MOST_LETTERS], THINKING)


STAND_IN = Parts(read=read, make=make, check=check, think=think)


def sample_for(wish: Wish) -> tuple[str, GameContent]:
    """One of our samples, with the goals that were asked for in turn."""
    kinds, year = KINDS[wish.subject], 1 if wish.year < 3 else 3
    type_ = wish.type or ("match" if "match" in kinds else kinds[0])
    sample = next(it for it in SAMPLES if (it.content.type, it.year) == (type_, year))
    # Our samples are as long as games were before D-32. A new one is shorter.
    short = with_questions(sample.content, questions(sample.content)[:MOST_QUESTIONS])
    return sample.title, with_goals(short, *(goal.code for goal in wish.goals))


def with_goals(content: GameContent, *codes: str | None) -> GameContent:
    asked = enumerate(questions(content))
    return with_questions(
        content, [it.model_copy(update={"goal": codes[n % len(codes)]}) for n, it in asked]
    )


def _words(wish: Wish) -> set[str]:
    return set(re.findall(r"[a-z]+", wish.prompt.lower()))


async def _take_time(wish: Wish) -> None:
    if "hang" in _words(wish):
        await asyncio.Event().wait()
    await asyncio.sleep(SLOW_STEP_SECONDS if "slow" in _words(wish) else 0)


def _is_right(question: object, content: GameContent) -> bool:
    match question:
        case QuickItem():
            worth = [value(it) == value(question.ask) for it in question.choices]
            return [n for n, same in enumerate(worth) if same] == [question.answer]
        case Pair():
            return _worth(question.left) == _worth(question.right)
        case SpotItem():
            slips = [n for n, line in enumerate(question.lines) if not is_true(line)]
            return slips == [question.wrong] and is_true(question.fix)
        case OrderItem():
            numbers = [int(it) for it in question.cards]
            return numbers == sorted(numbers, reverse=question.ask == "Biggest first")
        case SortItem() if isinstance(content, SortContent):
            label = next(it.label for it in content.groups if it.id == question.group)
            return _fits(int(question.text), label)
    return True


def _worth(text: str) -> int:
    return int(text.removeprefix("1 more than ")) + 1 if text.startswith("1 more") else value(text)


def _fits(number: int, label: str) -> bool:
    if label in {"Less than 10", "10 or more"}:
        return (number < 10) == (label == "Less than 10")
    return (number + 5) // 10 * 10 == int(label)
