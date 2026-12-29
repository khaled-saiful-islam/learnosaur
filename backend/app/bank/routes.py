"""The Games bank, only for parents. A child sees what their parent shares (BANK-8)."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, Response, status

from app.access.deps import SignedInParent, sign_in_first
from app.bank import service
from app.bank.schemas import BankPage, BankSearch, CopyFor, OpenBankGame
from app.children.routes import not_found as child_not_found
from app.children.service import ChildNotFoundError, FamilyGoneError
from app.db import Database
from app.games.schemas import GameToPlay, OpenGame
from app.games.service import open_game

router = APIRouter(prefix="/api/bank", tags=["games bank"])


@router.get("")
async def list_games(
    asked: Annotated[BankSearch, Query()], parent: SignedInParent, db: Database
) -> BankPage:
    try:
        return await service.list_games(db, parent.parent_id, asked)
    except ChildNotFoundError as error:
        raise child_not_found() from error


@router.get("/{bank_id}")
async def open_bank_game(
    bank_id: UUID, parent: SignedInParent, db: Database, child_id: UUID | None = None
) -> OpenBankGame:
    """`child_id` is only for `good_now`, as in the list."""
    try:
        return await service.open_game(db, parent.parent_id, bank_id, child_id)
    except ChildNotFoundError as error:
        raise child_not_found() from error


@router.get("/{bank_id}/round")
async def try_round(bank_id: UUID, parent: SignedInParent, db: Database) -> GameToPlay:
    """For a parent who plays it before taking it. Nothing is saved."""
    return await service.try_round(db, bank_id)


@router.post("/{bank_id}/copy", status_code=status.HTTP_201_CREATED)
async def copy_game(
    bank_id: UUID, wanted: CopyFor, parent: SignedInParent, db: Database, response: Response
) -> OpenGame:
    """The family's own game. If they had it already, that's a 200 with the same one."""
    try:
        game_id, is_new = await service.copy_game(
            db, parent.parent_id, bank_id, set(wanted.child_ids)
        )
    except ChildNotFoundError as error:
        raise child_not_found() from error
    except FamilyGoneError as error:
        raise sign_in_first() from error
    if not is_new:
        response.status_code = status.HTTP_200_OK
    return await open_game(db, parent, game_id)
