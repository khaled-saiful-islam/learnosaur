"""child sessions

Revision ID: 0004
Revises: 0003
"""

import sqlalchemy as sa
from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("sessions", sa.Column("child_id", sa.Uuid(), nullable=True))
    op.create_index(op.f("ix_sessions_child_id"), "sessions", ["child_id"], unique=False)
    op.create_foreign_key(
        op.f("fk_sessions_child_id"),
        "sessions",
        "children",
        ["child_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.create_check_constraint(
        op.f("ck_sessions_child_has_an_id"),
        "sessions",
        "(role = 'child') = (child_id is not null)",
    )


def downgrade() -> None:
    # Without its child, a child's session would mean nothing. They enter their PIN again.
    op.execute("delete from sessions where role = 'child'")
    op.drop_constraint(op.f("ck_sessions_child_has_an_id"), "sessions", type_="check")
    op.drop_constraint(op.f("fk_sessions_child_id"), "sessions", type_="foreignkey")
    op.drop_index(op.f("ix_sessions_child_id"), table_name="sessions")
    op.drop_column("sessions", "child_id")
