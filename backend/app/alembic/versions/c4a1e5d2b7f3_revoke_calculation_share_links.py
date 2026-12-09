"""Revoke share links of saved calculations and property evaluations

Saving a hidden cost calculation, financing assessment, ownership comparison,
property evaluation or ROI calculation used to create a share_id
automatically, so every saved record had a public lookup key its owner never
asked for. Sharing is now opt-in (POST .../{id}/share), and ROI calculations
have no public page at all. Clear the existing ids so nothing stays public
without consent; owners can create a new link at any time.

Revision ID: c4a1e5d2b7f3
Revises: j3k4a5b6c7d8
Create Date: 2026-12-09 22:00:00.000000

"""

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic
revision = "c4a1e5d2b7f3"
down_revision = "j3k4a5b6c7d8"
branch_labels = None
depends_on = None

# Fixed list (not built from user input) — safe to interpolate.
TABLES = (
    "hidden_cost_calculation",
    "financing_assessment",
    "ownership_comparison",
    "property_evaluation",
    "roi_calculation",
)


def upgrade() -> None:
    for table in TABLES:
        op.execute(
            sa.text(f"UPDATE {table} SET share_id = NULL WHERE share_id IS NOT NULL")
        )


def downgrade() -> None:
    # Irreversible by design: revoked links must not come back, and the old
    # share ids are gone. Leaving share_id NULL is valid for the old code.
    pass
