"""The shape of a data file, and of what a parent gets.

Both are agreed in `docs/plans/phase-3-maths-syllabus.md`.
"""

from collections.abc import Iterable, Iterator, Sized
from datetime import date
from typing import Annotated, Literal, Self, get_args

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    model_validator,
)

from app.children.schemas import Year
from app.making.parts import GameType
from app.values import Subject, Text

Practice = Literal["game", "together"]


def all_different[T: Iterable[str | int]](parts: T) -> T:
    seen: set[str | int] = set()
    for part in parts:
        if part in seen:
            raise ValueError(f"{part} is there twice.")
        seen.add(part)
    return parts


def not_empty[T: Sized](parts: T) -> T:
    """Pydantic's own rule would also complain about every list around a mistake."""
    if not parts:
        raise ValueError("There's nothing in it.")
    return parts


type Some[T] = Annotated[tuple[T, ...], AfterValidator(not_empty)]


def _name(length: int) -> StringConstraints:
    return StringConstraints(strip_whitespace=True, min_length=1, max_length=length)


class _Part(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True, strict=True)


class ObjectiveInFile(_Part):
    code: Annotated[str, Field(pattern=r"^\S{1,20}$")]
    years: Annotated[Some[Year], AfterValidator(all_different)]
    words: Annotated[str, _name(120)]
    practice: Practice


class TopicInFile(_Part):
    name: Text
    objectives: Some[ObjectiveInFile]


class AreaInFile(_Part):
    name: Text
    topics: Some[TopicInFile]

    @model_validator(mode="after")
    def topics_are_different(self) -> Self:
        all_different([topic.name for topic in self.topics])
        return self


class CurriculumInFile(_Part):
    id: Annotated[str, Field(pattern=r"^[a-z0-9-]{1,40}$")]
    name: Text


class SyllabusFile(_Part):
    curriculum: CurriculumInFile
    offered: bool
    # Any subject, so another curriculum can be tried out without changing code (CURR-3).
    subject: Annotated[str, Field(pattern=r"^[a-z0-9-]{1,20}$")]
    edition: Text
    source: Annotated[str, _name(500)]
    read_on: date
    notice: Annotated[str, _name(500)]
    areas: Some[AreaInFile]

    @model_validator(mode="after")
    def fits_together(self) -> Self:
        all_different([area.name for area in self.areas])
        all_different([objective.code for _, _, objective in self.objectives()])
        if self.offered and self.subject not in get_args(Subject):
            raise ValueError(f"The app has no subject '{self.subject}', so it can't be offered.")
        return self

    def objectives(self) -> Iterator[tuple[str, str, ObjectiveInFile]]:
        """Each with the names of its area and topic, in the order of the file."""
        for area in self.areas:
            for topic in area.topics:
                for objective in topic.objectives:
                    yield area.name, topic.name, objective


class ObjectiveOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    code: str
    words: str
    practice: Practice


class TopicOut(BaseModel):
    name: str
    objectives: list[ObjectiveOut]


class AreaOut(BaseModel):
    name: str
    topics: list[TopicOut]


class SubjectsOut(BaseModel):
    """The subjects with an offered list. The others aren't named."""

    subjects: list[Subject]
    # For each of them, the kinds of game that a parent can choose for a new one (D-30).
    kinds: dict[Subject, tuple[GameType, ...]]


class SyllabusOut(BaseModel):
    """What a child learns in one subject in one year."""

    curriculum: str
    edition: str
    notice: str
    subject: Subject
    year: int
    areas: list[AreaOut]
