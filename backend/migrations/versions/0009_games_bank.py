"""games bank"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0009"
down_revision = "0008"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "bank_games",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("slug", sa.String(length=100), nullable=False),
        sa.Column("title", sa.String(length=80), nullable=False),
        sa.Column("subject", sa.String(length=20), nullable=False),
        sa.Column("year", sa.SmallInteger(), nullable=False),
        sa.Column("level", sa.String(length=10), nullable=False),
        sa.Column("topic", sa.String(length=80), nullable=False),
        sa.Column("topic_position", sa.SmallInteger(), nullable=False),
        sa.Column("content", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("retired", sa.Boolean(), nullable=False),
        sa.CheckConstraint("year between 1 and 6", name=op.f("ck_bank_games_year_1_to_6")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_bank_games")),
        sa.UniqueConstraint("slug", name=op.f("uq_bank_games_slug")),
    )
    op.create_table(
        "bank_game_goals",
        sa.Column("bank_game_id", sa.Uuid(), nullable=False),
        sa.Column("objective_id", sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(
            ["bank_game_id"],
            ["bank_games.id"],
            name=op.f("fk_bank_game_goals_bank_game_id"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["objective_id"], ["objectives.id"], name=op.f("fk_bank_game_goals_objective_id")
        ),
        sa.PrimaryKeyConstraint("bank_game_id", "objective_id", name=op.f("pk_bank_game_goals")),
    )
    op.create_index(
        op.f("ix_bank_game_goals_objective_id"), "bank_game_goals", ["objective_id"], unique=False
    )
    op.add_column("games", sa.Column("bank_game_id", sa.Uuid(), nullable=True))
    op.create_foreign_key(
        op.f("fk_games_bank_game_id"),
        "games",
        "bank_games",
        ["bank_game_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.create_index(
        "uq_games_parent_id_bank_game_id", "games", ["parent_id", "bank_game_id"], unique=True
    )


def downgrade() -> None:
    """What families took stays theirs. Only where it came from is forgotten."""
    op.drop_index("uq_games_parent_id_bank_game_id", table_name="games")
    op.drop_constraint(op.f("fk_games_bank_game_id"), "games", type_="foreignkey")
    op.drop_column("games", "bank_game_id")
    op.drop_index(op.f("ix_bank_game_goals_objective_id"), table_name="bank_game_goals")
    op.drop_table("bank_game_goals")
    op.drop_table("bank_games")
