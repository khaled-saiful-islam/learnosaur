from datetime import datetime
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
    ColumnElement,
    DateTime,
    ForeignKey,
    Index,
    SmallInteger,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column

from app import clock
from app.db import Base

AN_IDEA = "idea-"


class Build(Base):
    """One time a parent asked for a game: what for, how it went and what it cost.

    An idea for a game that AI was asked for is here too, so there's one book for all it costs. Its
    `prompt_version` begins with `AN_IDEA`, and it never has a game (`ideas/book.py`).

    Nothing in it is about a child (D-26). It stays when its game is deleted, because it still
    counts towards the family's ten. The prompt goes with the game.
    """

    __tablename__ = "builds"
    __table_args__ = (
        CheckConstraint("year between 1 and 6", name="year_1_to_6"),
        CheckConstraint(
            "step in ('reading', 'writing', 'checking', 'ready', 'refused', 'failed')",
            name="known_step",
        ),
        CheckConstraint("game_id is null or step = 'ready'", name="game_only_when_ready"),
        Index("ix_builds_parent_id_created_at", "parent_id", "created_at"),
    )

    # Chosen by the parent's screen, so asking again after a lost reply is the same build.
    id: Mapped[UUID] = mapped_column(primary_key=True)
    parent_id: Mapped[UUID] = mapped_column(ForeignKey("parents.id", ondelete="CASCADE"))
    year: Mapped[int] = mapped_column(SmallInteger)
    subject: Mapped[str] = mapped_column(String(20))
    level: Mapped[str] = mapped_column(String(10))
    # Empty when the parent left it to us.
    type: Mapped[str | None] = mapped_column(String(10))
    # The codes the parent picked. The game's own are in `game_goals`.
    goals: Mapped[list[str]] = mapped_column(ARRAY(String(20)))
    # Without the children's nicknames (SAFE-4). Empty again when there's no game to keep it for.
    prompt: Mapped[str] = mapped_column(Text)
    step: Mapped[str] = mapped_column(String(10), default="reading")
    game_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("games.id", ondelete="SET NULL"), unique=True
    )
    # Our own words for the parent, when it's refused or failed.
    problem: Mapped[str | None] = mapped_column(Text)
    instead: Mapped[str | None] = mapped_column(Text)
    models: Mapped[list[str]] = mapped_column(ARRAY(Text), default=list)
    prompt_version: Mapped[str] = mapped_column(Text, default="")
    tokens: Mapped[int] = mapped_column(default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: clock.now()
    )
    moved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: clock.now())


def is_idea() -> ColumnElement[bool]:
    """Not a game that somebody asked for, but an idea for one."""
    return Build.prompt_version.startswith(AN_IDEA)
