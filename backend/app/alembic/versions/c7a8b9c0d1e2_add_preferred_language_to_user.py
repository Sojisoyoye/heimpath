"""Add preferred_language to user (#323)

Revision ID: c7a8b9c0d1e2
Revises: b6f7a8b9c0d1
Create Date: 2026-12-10
"""

import sqlalchemy as sa
from alembic import op

revision = "c7a8b9c0d1e2"
down_revision = "b6f7a8b9c0d1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "user",
        sa.Column(
            "preferred_language",
            sa.String(5),
            nullable=False,
            server_default="en",
        ),
    )


def downgrade() -> None:
    op.drop_column("user", "preferred_language")
