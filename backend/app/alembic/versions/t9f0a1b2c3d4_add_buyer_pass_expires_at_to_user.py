"""Add buyer_pass_expires_at to user (one-time Buyer Pass, #312)

Revision ID: t9f0a1b2c3d4
Revises: s8e9f0a1b2c3
Create Date: 2026-12-09 21:30:00.000000

"""

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision = "t9f0a1b2c3d4"
down_revision = "s8e9f0a1b2c3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "user",
        sa.Column("buyer_pass_expires_at", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("user", "buyer_pass_expires_at")
