from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    ValidationInfo,
    field_validator,
)

from app.children.schemas import Year
from app.games.content import GoalCode
from app.games.samples import Level
from app.making.parts import GameType
from app.making.prompt import MOST_LETTERS, tidy
from app.syllabus.schemas import all_different
from app.values import Subject

Step = Literal["reading", "writing", "checking", "ready", "refused", "failed"]
Prompt = Annotated[
    str,
    BeforeValidator(lambda text: tidy(text) if isinstance(text, str) else text),
    Field(max_length=MOST_LETTERS),
]


class AskForPrompt(BaseModel):
    model_config = ConfigDict(extra="forbid")

    year: Year
    subject: Subject
    level: Level
    goals: Annotated[list[GoalCode], Field(max_length=3), AfterValidator(all_different)]


class NewBuild(AskForPrompt):
    # Chosen by the screen, so asking again after a lost reply is the same build.
    id: UUID
    type: GameType | None
    prompt: Prompt

    @field_validator("prompt")
    @classmethod
    def something_to_go_by(cls, prompt: str, info: ValidationInfo) -> str:
        if not prompt and info.data.get("goals") == []:
            raise ValueError("Pick a goal or write what to practise.")
        return prompt


class BuildOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    step: Step
    game_id: UUID | None
    problem: str | None
    instead: str | None


class Left(BaseModel):
    left: int
    # When the next one comes back. Empty while they have them all.
    next_at: datetime | None


class SuggestedPrompt(BaseModel):
    prompt: str
    goals: list[str]
