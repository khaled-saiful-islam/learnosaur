"""Games written by hand, to play before AI makes any. Their answers are checked by tests.

They never claim to match a syllabus objective.
"""

from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.children.schemas import Year
from app.games.content import GameContent, Text

Subject = Literal["maths", "english", "science", "computing", "humanities"]
Level = Literal["easy", "medium", "advanced"]


class Sample(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    title: Text
    subject: Subject
    year: Year
    level: Level
    content: GameContent


SAMPLES = tuple(
    Sample.model_validate_json(path.read_bytes())
    for path in sorted((Path(__file__).parent / "samples").glob("*.json"))
)
