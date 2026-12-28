"""Games written by hand, to play before AI makes any. Their answers are checked by tests.

A question has a goal only if it really practises one of that year. "Round 32 to the nearest 10" is
work for Year 2, so that whole game has none.
"""

from pathlib import Path
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict

from app.children.schemas import Year
from app.games.content import GameContent, nothing_hidden
from app.values import Subject, Text

Level = Literal["easy", "medium", "advanced"]


class NewGame(BaseModel):
    """What a game needs before it's stored."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    title: Annotated[Text, AfterValidator(nothing_hidden)]
    subject: Subject
    year: Year
    level: Level
    content: GameContent


class Sample(NewGame):
    """Not every question has a goal. In a game that AI makes, each one must."""


SAMPLES = tuple(
    Sample.model_validate_json(path.read_bytes())
    for path in sorted((Path(__file__).parent / "samples").glob("*.json"))
)
