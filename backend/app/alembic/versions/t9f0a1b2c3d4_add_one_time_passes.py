"""Add the one-time pass: user pass columns and pass_purchase ledger (#312)

Revision ID: t9f0a1b2c3d4
Revises: c4a1e5d2b7f3
Create Date: 2026-12-09 22:00:00.000000

"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic
revision = "t9f0a1b2c3d4"
down_revision = "c4a1e5d2b7f3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("user", sa.Column("pass_code", sa.String(length=20), nullable=True))
    op.add_column(
        "user",
        sa.Column("pass_expires_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "user",
        sa.Column("pass_reminder_sent_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_user_pass_expires_at", "user", ["pass_expires_at"])

    op.create_table(
        "pass_purchase",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        # SET NULL, not CASCADE: payment records outlive account deletion.
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("pass_code", sa.String(length=20), nullable=False),
        # NULL = lifetime access.
        sa.Column("duration_months", sa.Integer(), nullable=True),
        sa.Column("amount_cents", sa.Integer(), nullable=False),
        sa.Column("currency", sa.String(length=3), nullable=False),
        sa.Column("stripe_checkout_session_id", sa.String(length=255), nullable=False),
        sa.Column("stripe_payment_intent_id", sa.String(length=255), nullable=True),
        sa.Column("purchased_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("refunded_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("disputed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "immediate_start_consent_at", sa.DateTime(timezone=True), nullable=True
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["user.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("stripe_checkout_session_id"),
    )
    op.create_index("ix_pass_purchase_user_id", "pass_purchase", ["user_id"])
    op.create_index(
        "ix_pass_purchase_stripe_payment_intent_id",
        "pass_purchase",
        ["stripe_payment_intent_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_pass_purchase_stripe_payment_intent_id", table_name="pass_purchase")
    op.drop_index("ix_pass_purchase_user_id", table_name="pass_purchase")
    op.drop_table("pass_purchase")
    op.drop_index("ix_user_pass_expires_at", table_name="user")
    op.drop_column("user", "pass_reminder_sent_at")
    op.drop_column("user", "pass_expires_at")
    op.drop_column("user", "pass_code")
