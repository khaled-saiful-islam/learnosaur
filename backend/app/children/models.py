from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, SmallInteger, String
from sqlalchemy.orm import Mapped, mapped_column

from app import clock
from app.db import Base


class Child(Base):
    """Everything we store about a child (SAFE-1). Ask the owner before adding a column."""

    __tablename__ = "children"
    __table_args__ = (CheckConstraint("year between 1 and 6", name="year_1_to_6"),)

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    parent_id: Mapped[UUID] = mapped_column(
        ForeignKey("parents.id", ondelete="CASCADE"), index=True
    )
    nickname: Mapped[str] = mapped_column(String(30))
    year: Mapped[int] = mapped_column(SmallInteger)
    curriculum: Mapped[str] = mapped_column(String(40))
    avatar: Mapped[str] = mapped_column(String(20))
    pin_hash: Mapped[str]
    wrong_pins: Mapped[int] = mapped_column(SmallInteger, default=0)
    # In the past, it's when the last wrong PIN was typed or a pause ended.
    pin_paused_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: clock.now()
    )
