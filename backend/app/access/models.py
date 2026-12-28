from datetime import datetime
from typing import Literal
from uuid import UUID, uuid4

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base

SessionRole = Literal["parent", "child"]


class Device(Base):
    """A browser where a parent has signed in. It may offer that family's children."""

    __tablename__ = "devices"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    parent_id: Mapped[UUID] = mapped_column(
        ForeignKey("parents.id", ondelete="CASCADE"), index=True
    )
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Session(Base):
    """Who is using a device now. One row per device, so a new person always replaces the last."""

    __tablename__ = "sessions"
    __table_args__ = (
        CheckConstraint("(role = 'child') = (child_id is not null)", name="child_has_an_id"),
    )

    device_id: Mapped[UUID] = mapped_column(
        ForeignKey("devices.id", ondelete="CASCADE"), primary_key=True
    )
    role: Mapped[SessionRole] = mapped_column(String(6))
    child_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("children.id", ondelete="CASCADE"), index=True
    )
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class SignInFailure(Base):
    """A wrong password. It counts for the family's linked device, or on any other for the email.

    The device leads to its family already, so its tries don't have the email.
    """

    __tablename__ = "sign_in_failures"
    __table_args__ = (
        CheckConstraint("(email is null) <> (device_id is null)", name="email_or_device"),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    email: Mapped[str | None] = mapped_column(String(254), index=True)
    device_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("devices.id", ondelete="CASCADE"), index=True
    )
    happened_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
