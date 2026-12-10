"""Add deep_dive to glossary_term

Long-form deep-dive content (example, risks, questions to ask) for key
glossary terms (#319). Content is filled in by seed_glossary on startup.

Revision ID: w2b3c4d5e6f7
Revises: t9f0a1b2c3d4
Create Date: 2026-12-10
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "w2b3c4d5e6f7"
down_revision = "t9f0a1b2c3d4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "glossary_term",
        sa.Column("deep_dive", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("glossary_term", "deep_dive")
