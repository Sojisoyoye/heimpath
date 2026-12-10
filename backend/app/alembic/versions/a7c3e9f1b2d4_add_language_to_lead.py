"""Add language to lead (#323)

Revision ID: a7c3e9f1b2d4
Revises: e9c0d1e2f3a4
Create Date: 2026-12-10

The checklist and drip emails go out in the language of the page the lead
signed up on. Existing leads signed up on English pages.
"""

import sqlalchemy as sa
from alembic import op

revision = "a7c3e9f1b2d4"
down_revision = "e9c0d1e2f3a4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "lead",
        sa.Column("language", sa.String(5), nullable=False, server_default="en"),
    )


def downgrade() -> None:
    op.drop_column("lead", "language")
