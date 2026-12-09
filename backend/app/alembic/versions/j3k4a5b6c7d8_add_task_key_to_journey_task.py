"""Add task_key to journey_task

Revision ID: j3k4a5b6c7d8
Revises: s8e9f0a1b2c3
Create Date: 2026-12-09 12:00:00.000000

Nullable, additive column: a stable key for tasks that other features
complete automatically (v3 "run_evaluation"). Existing rows stay NULL.
"""

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic
revision = "j3k4a5b6c7d8"
down_revision = "s8e9f0a1b2c3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "journey_task",
        sa.Column("task_key", sa.String(length=50), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("journey_task", "task_key")
