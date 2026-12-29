"""A parent deletes one question of a game (SHARE-4, D-32). It needs no AI, only our own rules."""

from collections import Counter
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.access.service import Actor
from app.games.content import (
    FEWEST_ON_A_TABLE,
    GameContent,
    Question,
    SortContent,
    questions,
    read_content,
    with_questions,
)
from app.games.models import Game, GameGoal
from app.games.service import GameNotFoundError
from app.syllabus.models import Objective
from app.voice.words import words_in

FEWEST_LEFT = 6


class NeededError(HTTPException):
    """The game can't be played without this question. `problem` is for the parent."""

    def __init__(self, problem: str) -> None:
        super().__init__(status.HTTP_409_CONFLICT, problem)


async def delete_question(
    db: AsyncSession, parent: Actor, game_id: UUID, item_id: str
) -> frozenset[str]:
    """Take one question out. If it's gone already, there's nothing to do.

    Returns the words the game no longer has, because their sounds can go too.
    """
    # Another parent waits here, and so does a change that has been checked. A child can start a
    # round of it meanwhile.
    theirs = select(Game).where(Game.id == game_id, Game.parent_id == parent.parent_id)
    game = await db.scalar(theirs.with_for_update(key_share=True))
    if game is None:
        raise GameNotFoundError
    before = read_content(game.content)
    gone = next((it for it in questions(before) if it.id == item_id), None)
    if gone is None:
        return frozenset()
    after = _without(before, gone)
    game.content = after.model_dump(mode="json")
    if gone.goal and gone.goal not in {it.goal for it in questions(after)}:
        await _practises_no_more(db, game_id, gone.goal)
    await db.commit()
    return words_in(before) - words_in(after)


def _without(content: GameContent, gone: Question) -> GameContent:
    left = [it for it in questions(content) if it is not gone]
    if len(left) < FEWEST_LEFT:
        raise NeededError(
            f"A game needs at least {FEWEST_LEFT} questions. "
            "Delete the whole game instead, or change this one."
        )
    if isinstance(content, SortContent):
        used = {getattr(it, "group", None) for it in left}
        for empty in (it for it in content.groups if it.id not in used):
            raise NeededError(
                f"It's the last egg for the nest \"{empty.label}\", and a nest can't be empty. "
                "Change this question instead, or delete another one."
            )
    tables = Counter(getattr(it, "table", 1) for it in left)
    if len(tables) > 1 and min(tables.values()) < FEWEST_ON_A_TABLE:
        # Its other pairs can't move: only pairs of one table were checked against each other.
        raise NeededError(
            "This pair always comes together with three others, and a child needs all four to "
            "choose from. Change this pair instead."
        )
    return with_questions(content, left)


async def _practises_no_more(db: AsyncSession, game_id: UUID, code: str) -> None:
    """It was the last question for this goal. What children practised with it still counts: that's
    kept without the game (D-28)."""
    goal = select(Objective.id).where(Objective.code == code)
    await db.execute(
        delete(GameGoal).where(GameGoal.game_id == game_id, GameGoal.objective_id.in_(goal))
    )
