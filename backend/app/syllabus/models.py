from datetime import date
from uuid import UUID, uuid4

from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    Index,
    SmallInteger,
    String,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.ext.hybrid import hybrid_property
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class SyllabusEdition(Base):
    """One subject of one curriculum, as one document has it. Only `load.py` writes here."""

    __tablename__ = "syllabus_editions"
    __table_args__ = (
        UniqueConstraint("curriculum_id", "subject", "edition"),
        # A parent gets one list for each subject.
        Index(
            "uq_syllabus_editions_offered_subject",
            "subject",
            unique=True,
            postgresql_where=text("offered"),
        ),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    curriculum_id: Mapped[str] = mapped_column(String(40))
    curriculum: Mapped[str] = mapped_column(String(80))
    subject: Mapped[str] = mapped_column(String(20))
    edition: Mapped[str] = mapped_column(String(80))
    source: Mapped[str] = mapped_column(String(500))
    read_on: Mapped[date]
    notice: Mapped[str] = mapped_column(String(500))
    offered: Mapped[bool]


class Objective(Base):
    """One thing a child learns. Link to its ID: that stays when its words are corrected."""

    __tablename__ = "objectives"
    __table_args__ = (
        UniqueConstraint("edition_id", "code"),
        CheckConstraint(
            "cardinality(years) > 0 and years <@ array[1,2,3,4,5,6]::smallint[]",
            name="years_1_to_6",
        ),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    # No cascade: an edition that something is linked to can't be deleted by accident.
    edition_id: Mapped[UUID] = mapped_column(ForeignKey("syllabus_editions.id"))
    code: Mapped[str] = mapped_column(String(20))
    years: Mapped[list[int]] = mapped_column(ARRAY(SmallInteger))
    area: Mapped[str] = mapped_column(String(80))
    topic: Mapped[str] = mapped_column(String(80))
    words: Mapped[str] = mapped_column(String(120))
    practice: Mapped[str] = mapped_column(String(10))
    # Its place in the whole file, counted from 0.
    position: Mapped[int] = mapped_column(SmallInteger)

    @hybrid_property
    def is_for_games(self) -> bool:
        """A game can practise it. The others are a "do together" (CURR-8)."""
        return self.practice == "game"
