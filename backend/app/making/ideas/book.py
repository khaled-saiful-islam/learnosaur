"""Writes down each idea that AI is asked for: thirty a day, and what they cost (COST-1, D-33).

They're in the same table as the games, so one sum shows everything AI has cost. An idea is a row
that says so in `prompt_version`. It never becomes a game, and it's none of the thirty tries.
"""

from collections.abc import Sequence
from uuid import UUID, uuid4

from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app import clock
from app.children.service import lock_family
from app.making import limits
from app.making.models import AN_IDEA, Build, is_idea
from app.making.parts import IdeaWish, Used


async def begin(db: AsyncSession, parent_id: UUID, wish: IdeaWish) -> UUID | None:
    """Take one of the thirty. None if they're used, and then nobody asks AI.

    A family's requests wait in line here, so ten taps at once can't take one too many.
    """
    await lock_family(db, parent_id)
    since = clock.now() - limits.AN_IDEA_COMES_BACK_AFTER
    had = await db.scalar(
        select(func.count())
        .select_from(Build)
        .where(Build.parent_id == parent_id, is_idea(), Build.created_at > since)
    )
    if (had or 0) >= limits.IDEAS_AT_ONCE:
        await db.rollback()
        return None
    id_ = uuid4()
    db.add(
        Build(
            id=id_,
            parent_id=parent_id,
            year=wish.year,
            subject=wish.subject,
            level=wish.level,
            goals=[it.code for it in wish.goals],
            # The idea itself is only in the parent's box, until they make a game from it.
            prompt="",
            # A server from before ideas would count it as a try, not as one of the ten games.
            step="failed",
            prompt_version=AN_IDEA,
            created_at=clock.now(),
            moved_at=clock.now(),
        )
    )
    await db.commit()  # Also gives back its connection: AI can take a while.
    return id_


async def end(db: AsyncSession, id_: UUID, used: Sequence[Used]) -> None:
    """What it cost. If nobody answered, it cost nothing, and it doesn't count."""
    tokens = sum(it.tokens for it in used)
    its_row = Build.id == id_
    if tokens == 0:
        await db.execute(delete(Build).where(its_row))
    else:
        versions = dict.fromkeys(it.prompt_version for it in used if it.prompt_version)
        models = dict.fromkeys(model for it in used for model in it.models)
        await db.execute(
            update(Build)
            .where(its_row)
            .values(
                tokens=tokens,
                models=list(models),
                prompt_version=AN_IDEA + ", ".join(versions),
                moved_at=clock.now(),
            )
            .execution_options(synchronize_session=False)
        )
    await db.commit()
