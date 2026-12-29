"""Who checks a game, and who has to agree. That depends on the subject (GAME-4, D-27)."""

import asyncio
import json
from collections.abc import Callable, Coroutine
from dataclasses import dataclass
from typing import Any

from app.making.ilmu import Answer, Ask, NoAnswerError, about_as_many_tokens, first_answer
from app.making.prompts import Asker
from app.values import Subject

# In our trial the first found all 26 faults we'd planted, the second about 7 in 10. But it's
# slower, so the second one steps in when it takes too long.
CHECKERS = ("ilmu-glm-5.3", "ilmu-glm-5.3-flash")


def code_knows(subject: Subject) -> bool:
    """Whether code works out most answers. In the other subjects it can't tell if one is right."""
    return subject == "maths"


def is_about_facts(subject: str) -> bool:
    """In Maths and English a child practises rules, and the same one again is good practice."""
    return subject not in ("maths", "english")


@dataclass(frozen=True)
class Checkers:
    read: Asker
    """Reads all the words. If one model gives no answer, the next one steps in."""
    solve: tuple[Asker, ...]
    """Each answers every question without being told the answer, and all have to agree with ours.
    With more than one, nobody steps in: a model that's silent has proven nothing. Instead
    `blind.py` asks it once more in smaller parts."""
    read_too: Asker | None = None
    """A second reader, where a game is about facts. The first one lets a half-truth through now
    and then, and finds the same one the next time. What this one sees counts too. If it's silent,
    the first one is enough."""

    async def at_once[T](self, *asked: Coroutine[Any, Any, T]) -> list[T]:
        """Raises NoAnswerError as soon as one gives no answer."""
        if len(self.solve) == 1:
            return await asyncio.gather(*asked)
        try:
            async with asyncio.TaskGroup() as group:
                tasks = [group.create_task(it) for it in asked]
        except ExceptionGroup as errors:
            # This round proves nothing any more, so the group has stopped the others.
            mistakes = [it for it in errors.exceptions if not isinstance(it, NoAnswerError)]
            raise (mistakes or errors.exceptions)[0] from None
        return [it.result() for it in tasks]

    async def both[A, B](
        self, one: Coroutine[Any, Any, A], other: Coroutine[Any, Any, B]
    ) -> tuple[A, B]:
        """The same for two of different kinds."""
        found: list[Any] = await self.at_once(one, other)
        return found[0], found[1]


def checkers_for(
    subject: Subject,
    ask: Ask,
    models: tuple[str, ...],
    *,
    most_tokens: int,
    patience: float,
    pay: Callable[[int], None] = lambda _: None,
) -> Checkers:
    """`pay` hears what each answer cost as soon as it's there, also if it's no use."""

    async def paid(
        model: str, system: str, user: str, *, most_tokens: int, patience: float
    ) -> Answer:
        try:
            answer = await ask(model, system, user, most_tokens=most_tokens, patience=patience)
        except NoAnswerError as error:
            pay(error.tokens)
            raise
        except asyncio.CancelledError:
            pay(about_as_many_tokens(system, user))
            raise
        pay(answer.tokens)
        return answer

    def first_of(*names: str) -> Asker:
        async def asker(system: str, about: dict[str, Any]) -> Answer:
            said = json.dumps(about, ensure_ascii=False)
            return await first_answer(
                paid, names, system, said, most_tokens=most_tokens, patience=patience
            )

        return asker

    steps_in = first_of(*models)
    if code_knows(subject):
        return Checkers(steps_in, (steps_in,))
    if len(set(models)) < 2:
        raise ValueError(f"Two different models have to agree on {subject}, not only {models}.")
    solvers = tuple(first_of(it) for it in models)
    return Checkers(steps_in, solvers, solvers[-1] if is_about_facts(subject) else None)
