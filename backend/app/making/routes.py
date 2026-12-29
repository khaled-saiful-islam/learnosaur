"""Making a game, and changing a question in one. Only for a parent."""

from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from fastapi.exceptions import RequestValidationError

from app.access.deps import SignedInParent, sign_in_first
from app.access.routes import wait_for
from app.children.service import FamilyGoneError
from app.db import Database
from app.games.schemas import OpenGame
from app.games.service import open_game
from app.making import changing, limits, running, service, suggest
from app.making.schemas import AskForPrompt, BuildOut, Left, NewBuild, SuggestedPrompt
from app.making.wiring import Parts, get_parts
from app.voice.sounds import OurVoice, forget

NOTHING_LEFT = (
    "Write what to practise, or pick a goal. We always take your child's name out, and then "
    "nothing was left."
)

router = APIRouter(prefix="/api", tags=["making games"])


def wrong(field: str) -> RequestValidationError:
    """The same reply as for any other field that makes no sense."""
    return RequestValidationError([{"loc": ("body", field), "type": "wrong"}])


@router.post("/builds", status_code=status.HTTP_201_CREATED)
async def start_build(
    new: NewBuild,
    parent: SignedInParent,
    db: Database,
    response: Response,
    parts: Annotated[Parts, Depends(get_parts)],
) -> BuildOut:
    """Answers straight away, and the game is made meanwhile. The parent can close the page."""
    try:
        build, job = await service.add_build(db, parent.parent_id, new)
    except service.UnknownGoalsError as error:
        raise wrong("goals") from error
    except service.UnknownKindError as error:
        raise wrong("type") from error
    except service.NothingAskedError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, NOTHING_LEFT) from error
    except service.NoneLeftError as error:
        used = (
            f"You've made {limits.GAMES_AT_ONCE} games."
            if error.has_made_ten
            else f"You've asked for {limits.TRIES_AT_ONCE} games."
        )
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"{used} Each one comes back after 24 hours.",
            wait_for(error.pause),
        ) from error
    except FamilyGoneError as error:
        raise sign_in_first() from error
    if job:
        running.start(job, parts)
    else:
        response.status_code = status.HTTP_200_OK
    return build


@router.get("/builds/left")
async def games_left(parent: SignedInParent, db: Database) -> Left:
    return await service.games_left(db, parent.parent_id)


@router.get("/builds/{build_id}")
async def how_it_goes(build_id: UUID, parent: SignedInParent, db: Database) -> BuildOut:
    return await service.find_build(db, parent.parent_id, build_id)


@router.post("/prompts")
async def suggest_prompt(
    asked: AskForPrompt,
    parent: SignedInParent,
    db: Database,
    parts: Annotated[Parts, Depends(get_parts)],
) -> SuggestedPrompt:
    """Another idea each time. It takes 15 seconds at most, because AI may have to think twice."""
    try:
        return await suggest.suggest_prompt(db, parent.parent_id, asked, parts.think)
    except service.UnknownGoalsError as error:
        raise wrong("goals") from error
    except FamilyGoneError as error:
        raise sign_in_first() from error


@router.put("/games/{game_id}/items/{item_id}")
async def change_question(
    game_id: UUID,
    item_id: str,
    question: dict[str, Any],
    parent: SignedInParent,
    db: Database,
    parts: Annotated[Parts, Depends(get_parts)],
    voice: OurVoice,
) -> OpenGame:
    """The whole question, as this type of game has it. It keeps its ID, its goal and its table.

    `instead_of` is the question as the parent saw it. If it has changed since, this is a 409.
    """
    await service.check_can_change(db, parent.parent_id, game_id)
    try:
        words = await changing.change_question(db, parent, game_id, item_id, question, parts.check)
    except changing.WrongFieldError as error:
        raise wrong(error.field) from error
    except changing.WrongQuestionError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, error.problem) from error
    await forget(db, voice, words)
    return await open_game(db, parent, game_id)
