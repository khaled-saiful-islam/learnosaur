from datetime import datetime
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, SmallInteger, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app import clock
from app.db import Base


class Game(Base):
    """A game a parent has. Nobody else sees it until there's a share."""

    __tablename__ = "games"
    __table_args__ = (
        CheckConstraint("year between 1 and 6", name="year_1_to_6"),
        # One copy of a ready-made game is enough for a family.
        Index("uq_games_parent_id_bank_game_id", "parent_id", "bank_game_id", unique=True),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    parent_id: Mapped[UUID] = mapped_column(
        ForeignKey("parents.id", ondelete="CASCADE"), index=True
    )
    title: Mapped[str] = mapped_column(String(80))
    subject: Mapped[str] = mapped_column(String(20))
    year: Mapped[int] = mapped_column(SmallInteger)
    level: Mapped[str] = mapped_column(String(10))
    # Its type is in here too. Read it with read_content, and don't load it for a list.
    content: Mapped[dict[str, Any]] = mapped_column(JSONB)
    # Only if they took it from the Games bank. It's theirs, whatever happens there (BANK-6).
    bank_game_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("bank_games.id", ondelete="SET NULL")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: clock.now()
    )


class GameGoal(Base):
    """This game practises this objective (CURR-6). Each question says which one it's for."""

    __tablename__ = "game_goals"

    game_id: Mapped[UUID] = mapped_column(
        ForeignKey("games.id", ondelete="CASCADE"), primary_key=True
    )
    # No cascade: an objective that a game is linked to can't be deleted by accident.
    objective_id: Mapped[UUID] = mapped_column(
        ForeignKey("objectives.id"), primary_key=True, index=True
    )


class Share(Base):
    """This child may see and play this game. Removing it keeps their rounds."""

    __tablename__ = "shares"

    game_id: Mapped[UUID] = mapped_column(
        ForeignKey("games.id", ondelete="CASCADE"), primary_key=True
    )
    child_id: Mapped[UUID] = mapped_column(
        ForeignKey("children.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    shared_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: clock.now()
    )


class Round(Base):
    """One time a child played one game. The result is empty until they finish.

    With `GoalPlay`, it's all we store about how they did (SAFE-1). Ask the owner before adding a
    column.
    """

    __tablename__ = "rounds"
    __table_args__ = (
        CheckConstraint(
            "num_nulls(finished_at, first_time_right, items, stars) in (0, 4)",
            name="whole_result_or_none",
        ),
        CheckConstraint("first_time_right between 0 and items", name="no_more_right_than_items"),
        CheckConstraint("stars between 1 and 3", name="stars_1_to_3"),
        Index("ix_rounds_child_id_game_id", "child_id", "game_id"),
    )

    # Chosen by the child's screen, so starting again after a lost reply is the same round.
    id: Mapped[UUID] = mapped_column(primary_key=True)
    game_id: Mapped[UUID] = mapped_column(ForeignKey("games.id", ondelete="CASCADE"), index=True)
    child_id: Mapped[UUID] = mapped_column(ForeignKey("children.id", ondelete="CASCADE"))
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: clock.now()
    )
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    first_time_right: Mapped[int | None] = mapped_column(SmallInteger)
    items: Mapped[int | None] = mapped_column(SmallInteger)
    stars: Mapped[int | None] = mapped_column(SmallInteger)
