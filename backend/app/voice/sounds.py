"""The sounds we keep. Each one says the words of a game, so it goes with them (SAFE-3)."""

import asyncio
import json
from collections.abc import Set
from datetime import timedelta
from pathlib import Path
from typing import Annotated
from uuid import UUID

from fastapi import Depends
from sqlalchemy import ARRAY, Text, bindparam, select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db import SessionFactory
from app.errors import log_where
from app.games.content import read_content
from app.games.models import Game
from app.voice.ilmu import Voice
from app.voice.words import words_in

# What the app itself says in a game, such as "Which nest does it go in?".
# The screens have the same list in `features/games/phrases.ts`.
PHRASES = frozenset(json.loads((Path(__file__).parent / "phrases.json").read_text()))

_voice = Voice(settings.ilmu_url, settings.ilmu_api_key.get_secret_value(), settings.sounds_folder)


def get_voice() -> Voice:
    return _voice


OurVoice = Annotated[Voice, Depends(get_voice)]

# For sounds that couldn't go at once
LOOK_AGAIN_AFTER = timedelta(minutes=5)
# A database that's too slow or can't be reached gives an OSError: TimeoutError is one too.
_DATABASE_PROBLEMS = (SQLAlchemyError, OSError)

# Every piece of every game, at any depth, that is one of these texts. Also of those in the Games
# bank: any parent may play them, so their sounds are kept for the next one.
_FOUND = text(
    """
    select distinct part #>> '{}'
    from (
        select content from games
        union all
        select content from bank_games where not retired
    ) as every_game
    cross join lateral jsonb_path_query(content, '$.**') as part
    where part #>> '{}' = any(:texts)
    """
).bindparams(bindparam("texts", type_=ARRAY(Text)))


async def forget(db: AsyncSession, voice: Voice, texts: Set[str]) -> None:
    """Delete the sounds of texts that a game no longer has, unless another game has them.

    Call it after the commit. Every family shares the sounds, so it looks through all games. If the
    database can't tell, they go later.
    """
    gone = texts - PHRASES
    if not gone:
        return
    try:
        still_said = await _in_a_game(db, gone)
    except _DATABASE_PROBLEMS as error:
        await _forget_later(db, voice, gone, error)
        return
    await voice.forget(gone - still_said, still_said | PHRASES)


async def _forget_later(db: AsyncSession, voice: Voice, texts: Set[str], error: Exception) -> None:
    """The game is gone, and that's what they asked for. Never tell them it didn't work."""
    log_where("Looking for sounds to delete", error)
    try:
        await voice.forget_later(texts)
    except OSError as problem:
        log_where("Writing down which sounds to delete", problem)
    # The reply may still need the database. A new connection doesn't wait for the slow one.
    await db.invalidate()


async def forget_the_rest(voice: Voice) -> None:
    """The sounds that couldn't go when their game did."""
    if texts := await voice.to_forget():
        async with SessionFactory() as db:
            await forget(db, voice, texts)


async def keep_forgetting(voice: Voice) -> None:
    """For as long as the server runs, and also what was left when it stopped."""
    while True:
        try:
            await forget_the_rest(voice)
        except Exception as error:
            log_where("Deleting sounds later", error)
        await asyncio.sleep(LOOK_AGAIN_AFTER.total_seconds())


async def _in_a_game(db: AsyncSession, texts: Set[str]) -> frozenset[str]:
    return frozenset(await db.scalars(_FOUND, {"texts": list(texts)}))


async def forget_if_gone(db: AsyncSession, voice: Voice, game_id: UUID, said: str) -> None:
    """For a new sound. Its game may have been deleted or changed while the sound was made."""
    try:
        is_said = await _says(db, game_id, said)
    except _DATABASE_PROBLEMS as error:
        await _forget_later(db, voice, {said}, error)
        return
    if not is_said:
        await forget(db, voice, {said})


async def _says(db: AsyncSession, game_id: UUID, said: str) -> bool:
    content = await db.scalar(select(Game.content).where(Game.id == game_id))
    return content is not None and said in words_in(read_content(content))
