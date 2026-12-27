"""What a child sees after entering their PIN. Games arrive in Phase 2."""

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel

from app.access.deps import SignedInChild
from app.children.models import Child
from app.db import Database

router = APIRouter(prefix="/api/child", tags=["child area"])


class Home(BaseModel):
    nickname: str
    avatar: str
    games: list[None] = []


@router.get("/home")
async def home(actor: SignedInChild, db: Database) -> Home:
    child = await db.get(Child, actor.child_id)
    if child is None:
        # Deleted a moment ago, so their session has ended too.
        raise HTTPException(status.HTTP_403_FORBIDDEN, "You can't open this from here.")
    return Home(nickname=child.nickname, avatar=child.avatar)
