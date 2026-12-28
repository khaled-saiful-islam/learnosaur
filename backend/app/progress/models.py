from datetime import datetime
from uuid import UUID

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, SmallInteger
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class GoalPlay(Base):
    """How one finished round went for one goal (CURR-7).

    It's all we store about that, and it stays when the game is deleted (SAFE-1, D-28). Ask the
    owner before adding a column.
    """

    __tablename__ = "goal_plays"
    __table_args__ = (
        CheckConstraint("asked > 0", name="something_was_asked"),
        CheckConstraint("got_right between 0 and asked", name="no_more_right_than_asked"),
        Index(
            "ix_goal_plays_child_id_objective_id_played_at", "child_id", "objective_id", "played_at"
        ),
    )

    # The round goes with its game, so this isn't a link. It makes sure that a round counts once.
    round_id: Mapped[UUID] = mapped_column(primary_key=True)
    # No cascade: a goal that somebody practised can't be deleted by accident.
    objective_id: Mapped[UUID] = mapped_column(ForeignKey("objectives.id"), primary_key=True)
    child_id: Mapped[UUID] = mapped_column(ForeignKey("children.id", ondelete="CASCADE"))
    played_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    asked: Mapped[int] = mapped_column(SmallInteger)
    # Right means first time.
    got_right: Mapped[int] = mapped_column(SmallInteger)
