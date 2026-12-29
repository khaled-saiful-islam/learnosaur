from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.games.content import MOST_IN_OLDER_GAMES, GameContent, Id


class _Seen(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    type: str
    subject: str
    level: str


class ParentsGame(_Seen):
    """A game in the parent's list."""

    year: int
    shared_with: list[UUID]


class GoalOut(BaseModel):
    """What a game practises, in words for a parent."""

    model_config = ConfigDict(from_attributes=True)

    code: str
    words: str


class OpenGame(ParentsGame):
    """`listen` is for trying it the way a child of that year plays it.

    The prompt is only there if AI made the game from one. `read_first`: AI made it, and only AI
    could check its reasons, so its parent reads that one can be wrong now and then (D-30).
    """

    listen: bool
    content: GameContent
    prompt: str | None
    read_first: bool
    goals: list[GoalOut]


class ChildsGame(_Seen):
    """A game on the child's home. New means never finished, and then there are no best stars."""

    is_new: bool
    best_stars: int | None


class GameToPlay(_Seen):
    """`id` is the game's. The screen already knows the round's, because it chose it.

    `content` has only the questions of this round. `more` says that the game has others too, so
    the next round is worth asking for.
    """

    listen: bool
    content: GameContent
    more: bool


class ShareWith(BaseModel):
    """Exactly these children, and nobody else."""

    model_config = ConfigDict(extra="forbid")

    child_ids: list[UUID]
    # Who had it when this person chose. If that has changed, they have to look again.
    instead_of: list[UUID]


class NewRound(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # Chosen by the screen, so starting again after a lost reply is the same round.
    id: UUID


class Tries(BaseModel):
    """How many tries each item took. 1 is right first time.

    Items that the game doesn't have may be in it, but never more than any game had.
    """

    model_config = ConfigDict(extra="forbid")

    tries: Annotated[
        dict[Id, Annotated[int, Field(strict=True, ge=1, le=99)]],
        Field(max_length=MOST_IN_OLDER_GAMES),
    ]


class Result(BaseModel):
    stars: int
    best_stars: int
