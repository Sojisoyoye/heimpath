"""widen share_id columns for 128-bit ids

New share links use secrets.token_urlsafe(16) (22 characters). Existing
11-character ids keep working; only the column width changes.

Revision ID: 3f688d9d5981
Revises: a483d1ca713b
Create Date: 2026-12-12 15:48:32.426218

"""

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision = "3f688d9d5981"
down_revision = "a483d1ca713b"
branch_labels = None
depends_on = None

TABLES = (
    "contract_analysis",
    "document",
    "financing_assessment",
    "hidden_cost_calculation",
    "ownership_comparison",
    "property_evaluation",
    "roi_calculation",
)


def upgrade():
    for table in TABLES:
        op.alter_column(
            table,
            "share_id",
            existing_type=sa.String(length=12),
            type_=sa.String(length=32),
            existing_nullable=True,
        )


def downgrade():
    for table in TABLES:
        # Longer ids cannot fit back into 12 characters: revoke those links.
        op.execute(
            sa.text(f"UPDATE {table} SET share_id = NULL WHERE length(share_id) > 12")
        )
        op.alter_column(
            table,
            "share_id",
            existing_type=sa.String(length=32),
            type_=sa.String(length=12),
            existing_nullable=True,
        )
