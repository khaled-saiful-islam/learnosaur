"""The parent's games. A child's side is in `child_area`."""

from uuid import UUID

from fastapi import APIRouter, status

from app.access.deps import SignedInParent, sign_in_first
from app.children.routes import not_found as child_not_found
from app.children.service import ChildNotFoundError, FamilyGoneError
from app.db import Database
from app.games import fewer, rounds, service
from app.games.schemas import GameToPlay, OpenGame, ParentsGame, ShareWith
from app.voice.sounds import OurVoice, forget

router = APIRouter(prefix="/api/games", tags=["games"])


@router.get("")
async def list_games(parent: SignedInParent, db: Database) -> list[ParentsGame]:
    return await service.list_games(db, parent.parent_id)


@router.get("/{game_id}")
async def open_game(game_id: UUID, parent: SignedInParent, db: Database) -> OpenGame:
    return await service.open_game(db, parent, game_id)


@router.get("/{game_id}/round")
async def try_round(game_id: UUID, parent: SignedInParent, db: Database) -> GameToPlay:
    """The questions a child would get, for a parent who plays it. Other ones each time, if there
    are more. Nothing is saved."""
    return await rounds.try_round(db, parent, game_id)


@router.put("/{game_id}/shares")
async def share_game(
    game_id: UUID, sharing: ShareWith, parent: SignedInParent, db: Database
) -> ParentsGame:
    try:
        return await service.share_game(
            db, parent.parent_id, game_id, set(sharing.child_ids), set(sharing.instead_of)
        )
    except ChildNotFoundError as error:
        raise child_not_found() from error
    except FamilyGoneError as error:
        raise sign_in_first() from error


@router.delete("/{game_id}/items/{item_id}")
async def delete_question(
    game_id: UUID, item_id: str, parent: SignedInParent, db: Database, voice: OurVoice
) -> OpenGame:
    """The game as it is now. If it can't do without this question, it's a 409 that says why."""
    words = await fewer.delete_question(db, parent, game_id, item_id)
    await forget(db, voice, words)
    return await service.open_game(db, parent, game_id)


@router.delete("/{game_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_game(game_id: UUID, parent: SignedInParent, db: Database, voice: OurVoice) -> None:
    try:
        words = await service.delete_game(db, parent.parent_id, game_id)
    except FamilyGoneError as error:
        raise sign_in_first() from error
    await forget(db, voice, words)
