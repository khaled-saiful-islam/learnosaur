"""What a child sees and does after entering their PIN."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel

from app.access.deps import SignedInChild
from app.children.models import Child
from app.db import Database
from app.games import rounds
from app.games.schemas import ChildsGame, GameToPlay, NewRound, Result, Tries

router = APIRouter(prefix="/api/child", tags=["child area"])


async def child_here(actor: SignedInChild, db: Database) -> Child:
    child = await db.get(Child, actor.child_id)
    if child is None:
        # Deleted a moment ago, so their session has ended too.
        raise HTTPException(status.HTTP_403_FORBIDDEN, "You can't open this from here.")
    return child


ChildHere = Annotated[Child, Depends(child_here)]


class Home(BaseModel):
    nickname: str
    avatar: str
    games: list[ChildsGame]


@router.get("/home")
async def home(child: ChildHere, db: Database) -> Home:
    games = await rounds.games_for_child(db, child.id)
    return Home(nickname=child.nickname, avatar=child.avatar, games=games)


@router.post("/games/{game_id}/rounds", status_code=status.HTTP_201_CREATED)
async def start_round(game_id: UUID, new: NewRound, child: ChildHere, db: Database) -> GameToPlay:
    return await rounds.start_round(db, child.id, game_id, new.id)


@router.put("/rounds/{round_id}")
async def finish_round(round_id: UUID, done: Tries, child: ChildHere, db: Database) -> Result:
    """Sending it again changes nothing, and gets the first result."""
    try:
        return await rounds.finish_round(db, child.id, round_id, done.tries)
    except rounds.WrongItemsError as error:
        # The same reply as for any other tries that make no sense.
        raise RequestValidationError([{"loc": ("body", "tries"), "type": "wrong_items"}]) from error
