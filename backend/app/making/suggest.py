"""Suggest a prompt (MAKE-3). It builds nothing, and it needs no AI."""

import secrets
from collections.abc import Sequence
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.games.models import Game, GameGoal
from app.games.samples import Level
from app.making.prompt import MOST_LETTERS
from app.making.schemas import AskForPrompt, SuggestedPrompt
from app.making.service import offered_goals
from app.syllabus.models import Objective

_HOW_HARD: dict[Level, str] = {
    "easy": "Start gently, with small steps.",
    "medium": "Mix easy questions with harder ones.",
    "advanced": "Make the questions a real challenge.",
}


async def suggest_prompt(db: AsyncSession, parent_id: UUID, asked: AskForPrompt) -> SuggestedPrompt:
    """For the goals they picked (MAKE-12), or else for one they have no game for yet."""
    offered = await offered_goals(db, asked.subject, asked.year, asked.goals)
    goals = [it for code, it in offered.items() if code in asked.goals]
    if not goals:
        made = select(GameGoal.objective_id).join(Game).where(Game.parent_id == parent_id)
        known = set(await db.scalars(made))
        new = [it for it in offered.values() if it.id not in known]
        goals = [secrets.choice(new or list(offered.values()))]
    return SuggestedPrompt(prompt=_in_words(goals, asked.level), goals=[it.code for it in goals])


def _in_words(goals: Sequence[Objective], level: Level) -> str:
    """Our words for the goals if they fit in the box, and otherwise the names of their topics."""
    words = _practise([it.words for it in goals])
    topics = _practise(list(dict.fromkeys(it.topic for it in goals)))
    options = (f"{words} {_HOW_HARD[level]}", f"{topics} {_HOW_HARD[level]}")
    return next((it for it in options if len(it) <= MOST_LETTERS), topics)


def _practise(what: Sequence[str]) -> str:
    return f"Practise this: {'. And this: '.join(what)}."
