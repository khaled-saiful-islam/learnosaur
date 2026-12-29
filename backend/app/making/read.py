"""Understands what a parent wants to practise, or refuses it kindly (MAKE-6, MAKE-7)."""

import asyncio
import json
import logging
from typing import Any

from app.making.ilmu import Answer, Ask, NoAnswerError
from app.making.parts import Failed, Goal, Refused, Understood, Used, Wish
from app.making.prompts import SUBJECTS, about_child, prompts_for

logger = logging.getLogger(__name__)

# In our trial each missed one unsuitable prompt of 70, but not the same one. So either of them can
# stop an unsuitable prompt. For any other refusal they have to agree: alone, they're too strict at
# random.
READER, SECOND_READER = "ilmu-v3.1", "ilmu-glm-5.3-flash"
_SECONDS = 20.0
_MOST_TOKENS = 1_500
_MOST_GOALS = 3

# Always our own words. What the model says about a parent's prompt is never shown to them.
_PROBLEMS = {
    "unsuitable": "That isn't something for a children's game.",
    "another subject": "That isn't {subject}, and this game is for {subject}.",
    "later year": "Children learn that after Year {year}, so we can't make it for this child yet.",
    "nothing to learn": "We can only make games that practise something from school.",
    "unclear": "We couldn't tell what you'd like to practise.",
}


class PromptReader:
    def __init__(self, ask: Ask, *, model: str = READER, second_model: str = SECOND_READER) -> None:
        self._ask = ask
        self._models = (model, second_model)

    async def __call__(
        self, wish: Wish, offered: tuple[Goal, ...]
    ) -> Understood | Refused | Failed:
        if wish.goals and not wish.prompt.strip():
            return Understood(wish.goals)
        about = about_child(wish.year, wish.subject) | {
            "goals": {it.code: f"{it.topic}: {it.words}" for it in offered},
            "parent_wrote": wish.prompt,
        }
        prompts = prompts_for(wish.subject)
        answers = await asyncio.gather(
            *(self._read(model, prompts.read, about) for model in self._models)
        )
        used = Used(self._models, prompts.version, sum(it.tokens for it in answers))
        said = [(it.said.get("verdict"), _known(it.said.get("goals"), offered)) for it in answers]
        is_unsuitable = "unsuitable" in [it for it, _ in said]
        # One that says so is enough. The other may have found it too bad to answer at all.
        if not is_unsuitable and not all(
            isinstance(it, str) and it in ("fine", *_PROBLEMS) for it, _ in said
        ):
            return Failed(used)
        if not is_unsuitable:
            for verdict, found in said:
                # What the parent picked themselves counts for more than what a model makes of it.
                if verdict == "fine" and (goals := wish.goals or found):
                    return Understood(goals, used)
        verdict = "unsuitable" if is_unsuitable else str(said[0][0])
        problem = _PROBLEMS["unclear" if verdict == "fine" else verdict]
        closest = wish.goals or said[0][1] or said[1][1]
        return Refused(
            problem.format(subject=SUBJECTS[wish.subject], year=wish.year), _instead(closest), used
        )

    async def _read(self, model: str, prompt: str, about: dict[str, Any]) -> Answer:
        try:
            return await self._ask(
                model,
                prompt,
                json.dumps(about, ensure_ascii=False),
                most_tokens=_MOST_TOKENS,
                patience=_SECONDS,
            )
        except NoAnswerError as error:
            logger.warning("A reader gave no answer: %s", error)
            return Answer({}, error.tokens)


def _known(codes: object, offered: tuple[Goal, ...]) -> tuple[Goal, ...]:
    if not isinstance(codes, list):
        return ()
    return tuple(it for it in offered if it.code in codes)[:_MOST_GOALS]


def _instead(goals: tuple[Goal, ...]) -> str | None:
    """In the words of the syllabus list, which a parent may read. Never the model's."""
    return f"Practise this: {goals[0].words}." if goals else None
