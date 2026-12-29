from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import CheckConstraint, ForeignKey, SmallInteger, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class BankGame(Base):
    """A ready-made game that every family can take a copy of (BANK-2). Only `load.py` writes here.

    Families' games link to its ID, so a row is never deleted: a game that leaves is `retired`.
    """

    __tablename__ = "bank_games"
    __table_args__ = (CheckConstraint("year between 1 and 6", name="year_1_to_6"),)

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    # The name of its file, and what it's known by for ever.
    slug: Mapped[str] = mapped_column(String(100), unique=True)
    title: Mapped[str] = mapped_column(String(80))
    subject: Mapped[str] = mapped_column(String(20))
    year: Mapped[int] = mapped_column(SmallInteger)
    level: Mapped[str] = mapped_column(String(10))
    # The words for its shelf, and where that shelf stands: the syllabus topic of its first question
    # and the place of that topic in the list. Worked out each time it's loaded.
    topic: Mapped[str] = mapped_column(String(80))
    topic_position: Mapped[int] = mapped_column(SmallInteger)
    content: Mapped[dict[str, Any]] = mapped_column(JSONB)
    retired: Mapped[bool]


class BankGameGoal(Base):
    """This game practises this objective, as in `GameGoal`."""

    __tablename__ = "bank_game_goals"

    bank_game_id: Mapped[UUID] = mapped_column(
        ForeignKey("bank_games.id", ondelete="CASCADE"), primary_key=True
    )
    # No cascade: an objective that a game is linked to can't be deleted by accident.
    objective_id: Mapped[UUID] = mapped_column(
        ForeignKey("objectives.id"), primary_key=True, index=True
    )
