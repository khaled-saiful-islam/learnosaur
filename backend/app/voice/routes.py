"""Reading a game's words aloud (GAME-7)."""

import json
import re
from pathlib import Path
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Response, status

from app.access.deps import SignedInPlayer
from app.config import settings
from app.db import Database
from app.games.service import GameNotFoundError, content_for_player
from app.voice.ilmu import NoVoiceError, Voice
from app.voice.words import words_in

router = APIRouter(prefix="/api/voice", tags=["voice"])

# What the app itself says in a game, such as "Which nest does it go in?".
# The screens have the same list in `features/games/phrases.ts`.
PHRASES = frozenset(json.loads((Path(__file__).parent / "phrases.json").read_text()))

_voice = Voice(settings.ilmu_url, settings.ilmu_api_key.get_secret_value(), settings.sounds_folder)


def get_voice() -> Voice:
    return _voice


def as_asked(sound: bytes, wanted: str | None) -> Response:
    """The sound, or the part of it that was asked for. iPhones play nothing without this.

    They ask for the first two bytes, and then for the rest. Anything else gets the whole sound.
    """
    headers = {"Accept-Ranges": "bytes"}
    asked = re.fullmatch(r"bytes=(\d{1,9})-(\d{0,9})", wanted or "")
    if asked:
        first = int(asked[1])
        last = min(int(asked[2] or len(sound)), len(sound) - 1)
        if first <= last:
            headers["Content-Range"] = f"bytes {first}-{last}/{len(sound)}"
            part = sound[first : last + 1]
            return Response(part, status.HTTP_206_PARTIAL_CONTENT, headers, "audio/mpeg")
    return Response(sound, headers=headers, media_type="audio/mpeg")


@router.get("/{game_id}", response_class=Response)
async def read_aloud(
    game_id: UUID,
    text: Annotated[str, Query(min_length=1, max_length=160)],
    player: SignedInPlayer,
    db: Database,
    voice: Annotated[Voice, Depends(get_voice)],
    wanted: Annotated[str | None, Header(alias="Range")] = None,
) -> Response:
    """Only words from a game this person may play: this isn't a voice for anything else."""
    try:
        content = await content_for_player(db, player, game_id)
    except GameNotFoundError as error:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "We can't find that game.") from error
    if text not in words_in(content) | PHRASES:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "That isn't in this game.")
    # The voice can take seconds. Others need the database meanwhile.
    await db.close()
    try:
        sound = await voice.read_aloud(text)
    except NoVoiceError as error:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "There's no voice just now."
        ) from error
    return as_asked(sound, wanted)
