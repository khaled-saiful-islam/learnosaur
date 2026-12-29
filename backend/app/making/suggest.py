"""Suggest an idea for a game (MAKE-3). It builds nothing. AI writes it, or else our own code."""

import asyncio
from collections.abc import Sequence
from random import SystemRandom
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.children.service import list_children
from app.errors import log_where
from app.games.models import Game, GameGoal
from app.making import limits
from app.making.ideas import book
from app.making.ideas.sparks import Sparks
from app.making.ideas.written import write_idea
from app.making.kinds import kinds_for
from app.making.parts import Goal, IdeaWish, Thinker, Used
from app.making.schemas import AskForPrompt, SuggestedPrompt
from app.making.service import as_goals, offered_goals
from app.making.spending import paid_even_if_it_breaks

_rng = SystemRandom()
_sparks = Sparks(_rng)


async def suggest_prompt(
    db: AsyncSession, parent_id: UUID, asked: AskForPrompt, think: Thinker
) -> SuggestedPrompt:
    """Another one each time. If AI is slow, broken or used up, the parent doesn't notice."""
    goals = await _goals_for(db, parent_id, asked)
    nicknames = [child.nickname for child in await list_children(db, parent_id)]
    wish = IdeaWish(
        year=asked.year,
        subject=asked.subject,
        level=asked.level,
        goals=goals,
        kinds=kinds_for(asked.subject, asked.level),
        spark=_sparks.next_for(parent_id, nicknames),
    )
    idea = await _from_ai(db, parent_id, wish, nicknames, think)
    return SuggestedPrompt(prompt=idea or write_idea(wish, _rng), goals=[it.code for it in goals])


async def _goals_for(db: AsyncSession, parent_id: UUID, asked: AskForPrompt) -> tuple[Goal, ...]:
    """The goals they picked (MAKE-12), or else one they have no game for yet."""
    offered = await offered_goals(db, asked.subject, asked.year, asked.goals)
    goals = [it for code, it in offered.items() if code in asked.goals]
    if not goals:
        made = select(GameGoal.objective_id).join(Game).where(Game.parent_id == parent_id)
        known = set(await db.scalars(made))
        new = [it for it in offered.values() if it.id not in known]
        goals = [_rng.choice(new or list(offered.values()))]
    return as_goals(goals)


async def _from_ai(
    db: AsyncSession, parent_id: UUID, wish: IdeaWish, nicknames: Sequence[str], think: Thinker
) -> str | None:
    """None when they've had thirty today, or when nothing good comes back in time."""
    page = await book.begin(db, parent_id, wish)
    if page is None:
        return None
    used: list[Used] = []
    idea = None
    try:
        async with asyncio.timeout(limits.AN_IDEA_TAKES_AT_MOST.total_seconds()):
            with paid_even_if_it_breaks(used):
                thought = await think(wish, nicknames)
        used.append(thought.used)
        idea = thought.idea
    except Exception as error:
        log_where("An idea", error)
    await book.end(db, page, used)
    return idea
