from datetime import datetime

from pydantic import BaseModel

from app.progress.states import State


class GoalProgress(BaseModel):
    """`right`, `asked` and `plays` are what the state was worked out from."""

    code: str
    state: State
    right: int
    asked: int
    plays: int
    last_played: datetime


class ProgressOut(BaseModel):
    """Only the goals with at least one finished play. The others aren't practised yet."""

    goals: list[GoalProgress]
