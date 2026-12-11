"""Add language to AI-generated results

Revision ID: u7w9y1a3c5e7
Revises: t6v8x0z2b4d6
Create Date: 2026-12-11

Records which language the AI wrote a result's free text in, so the app can
label it correctly (task #323). Existing rows were all written in English,
so the server default fills them with "en".
"""

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision = "u7w9y1a3c5e7"
down_revision = "t6v8x0z2b4d6"
branch_labels = None
depends_on = None

_TABLES = ("contract_analysis", "document_translation")


def upgrade() -> None:
    for table in _TABLES:
        op.add_column(
            table,
            sa.Column(
                "language", sa.String(length=5), nullable=False, server_default="en"
            ),
        )


def downgrade() -> None:
    for table in _TABLES:
        op.drop_column(table, "language")
