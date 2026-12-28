"""device pauses"""

import sqlalchemy as sa
from alembic import op

# The app before this one counts every wrong password for the email, whatever the device.
_GIVE_THE_EMAIL_BACK = """
    update sign_in_failures set email = parents.email
    from devices join parents on parents.id = devices.parent_id
    where devices.id = sign_in_failures.device_id
"""

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("sign_in_failures", sa.Column("device_id", sa.Uuid(), nullable=True))
    op.create_index(
        op.f("ix_sign_in_failures_device_id"), "sign_in_failures", ["device_id"], unique=False
    )
    op.create_foreign_key(
        op.f("fk_sign_in_failures_device_id"),
        "sign_in_failures",
        "devices",
        ["device_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.alter_column("sign_in_failures", "email", nullable=True)
    op.create_check_constraint(
        op.f("ck_sign_in_failures_email_or_device"),
        "sign_in_failures",
        "(email is null) <> (device_id is null)",
    )


def downgrade() -> None:
    op.drop_constraint(
        op.f("ck_sign_in_failures_email_or_device"), "sign_in_failures", type_="check"
    )
    op.execute(_GIVE_THE_EMAIL_BACK)
    op.alter_column("sign_in_failures", "email", nullable=False)
    op.drop_constraint(
        op.f("fk_sign_in_failures_device_id"), "sign_in_failures", type_="foreignkey"
    )
    op.drop_index(op.f("ix_sign_in_failures_device_id"), table_name="sign_in_failures")
    op.drop_column("sign_in_failures", "device_id")
