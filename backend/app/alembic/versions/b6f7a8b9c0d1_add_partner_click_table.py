"""Add partner_click table for affiliate click reconciliation (#314)

Revision ID: b6f7a8b9c0d1
Revises: a5e6f7a8b9c0
Create Date: 2026-12-10
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "b6f7a8b9c0d1"
down_revision = "a5e6f7a8b9c0"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "partner_click",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("partner", sa.String(40), nullable=False),
        sa.Column("category", sa.String(20), nullable=False),
        sa.Column("placement", sa.String(30), nullable=False),
        sa.Column("calculator", sa.String(40), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_partner_click_partner", "partner_click", ["partner"])
    op.create_index("ix_partner_click_created_at", "partner_click", ["created_at"])


def downgrade() -> None:
    op.drop_index("ix_partner_click_created_at", table_name="partner_click")
    op.drop_index("ix_partner_click_partner", table_name="partner_click")
    op.drop_table("partner_click")
