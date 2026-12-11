"""Add notification params for read-time localisation

Revision ID: t6v8x0z2b4d6
Revises: r5t7v9x1z3b5
Create Date: 2026-12-11

Stores the catalogue key and values a notification's title and message were
written from, so the API can show them in the reader's language (task #323).
Existing rows keep NULL and their stored English text.
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = "t6v8x0z2b4d6"
down_revision = "r5t7v9x1z3b5"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "notification",
        sa.Column("params", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("notification", "params")
