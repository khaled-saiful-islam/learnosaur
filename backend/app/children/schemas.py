import unicodedata
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints

Avatar = Literal["rex", "trike", "stego", "bronto", "ptero", "ankylo"]
Curriculum = Literal["cambridge-primary"]

# Letters and signs that look like nothing at all: Hangul fillers and an empty Braille cell.
_BLANKS = {"\u115f", "\u1160", "\u2800", "\u3164", "\uffa0"}
# Joins letters in some scripts, and parts of some emoji, so a name may need it.
_JOINERS = {"\u200c", "\u200d"}


def shows_properly(name: str) -> str:
    """Refuse control and invisible characters: they can hide a name or turn it back to front."""
    kinds = [unicodedata.category(letter) for letter in name if letter not in _JOINERS]
    if not {"Cc", "Cf", "Co", "Cs", "Zl", "Zp"}.isdisjoint(kinds) or not _BLANKS.isdisjoint(name):
        raise ValueError("The nickname has a character that can't be shown.")
    if all(kind.startswith(("M", "Z")) for kind in kinds):
        raise ValueError("The nickname has nothing to show.")
    return name


Nickname = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=30),
    AfterValidator(shows_properly),
]
Year = Annotated[int, Field(strict=True, ge=1, le=6)]
Pin = Annotated[str, Field(pattern=r"^[0-9]{4}$")]


class NewChild(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # Chosen by the screen, so saving again after a lost reply doesn't add the child twice.
    id: UUID | None = None
    nickname: Nickname
    year: Year
    curriculum: Curriculum = "cambridge-primary"
    avatar: Avatar
    pin: Pin


class ChildChanges(BaseModel):
    """Only what's sent is changed. The defaults are never used."""

    model_config = ConfigDict(extra="forbid")

    nickname: Nickname = ""
    year: Year = 1
    avatar: Avatar = "rex"


class NewPin(BaseModel):
    model_config = ConfigDict(extra="forbid")

    pin: Pin


class ChildCard(BaseModel):
    """Who a child is. A device never gets it before their PIN is typed (D-31)."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    nickname: str
    avatar: str


class ChildOut(ChildCard):
    year: int
    curriculum: str
