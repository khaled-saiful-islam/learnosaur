"""The shape of a file in `games/`, and of what a parent gets."""

from typing import Annotated
from uuid import UUID

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StringConstraints,
)

from app.games.content import GameContent
from app.games.samples import Level, NewGame
from app.games.schemas import GoalOut
from app.making.parts import GameType
from app.values import Subject, one_spelling

FEWEST_READERS = 2


def by_two(readers: tuple[str, ...]) -> tuple[str, ...]:
    """BANK-7. The same one twice is still one."""
    if len({it.casefold() for it in readers}) < FEWEST_READERS:
        raise ValueError("At least two have to read every question before a game goes in.")
    return readers


class BankFile(NewGame):
    """One ready-made game. The name of its file is its slug."""

    # Roles, such as "lead" and "qa"
    read_by: Annotated[
        tuple[
            Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20)],
            ...,
        ],
        AfterValidator(by_two),
    ]
    # Out of the bank for everybody. Families who have a copy keep it.
    retired: bool = False


# An iPhone types curly quotes, and our games and the syllabus have straight ones. Postgres has no
# letter 0 at all.
_AS_WE_WRITE = str.maketrans(
    {"\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"', "\0": " "}
)


def _as_we_write(words: object) -> object:
    return words.translate(_AS_WE_WRITE) if isinstance(words, str) else words


class BankSearch(BaseModel):
    """What a parent is looking for. Each part is optional."""

    year: Annotated[int, Field(ge=1, le=6)] | None = None
    subject: Subject | None = None
    level: Level | None = None
    search: Annotated[
        str,
        BeforeValidator(_as_we_write),
        StringConstraints(strip_whitespace=True, max_length=80),
        AfterValidator(one_spelling),
    ] = ""
    # The child it's for, so that what's good for them now comes first.
    child_id: UUID | None = None
    page: Annotated[int, Field(ge=1)] = 1


class BankGameOut(BaseModel):
    """A game on a shelf. `yours` is the family's own copy, if they have one."""

    id: UUID
    title: str
    type: GameType
    subject: Subject
    year: int
    level: Level
    topic: str
    questions: int
    goals: list[GoalOut]
    yours: UUID | None
    good_now: bool


class BankPage(BaseModel):
    """`page` is the one they get: the last one, if they asked for one after it."""

    games: list[BankGameOut]
    page: int
    pages: int
    total: int


class OpenBankGame(BankGameOut):
    content: GameContent


class CopyFor(BaseModel):
    """The children who get it now. Whoever has it already keeps it."""

    model_config = ConfigDict(extra="forbid")

    child_ids: list[UUID]
