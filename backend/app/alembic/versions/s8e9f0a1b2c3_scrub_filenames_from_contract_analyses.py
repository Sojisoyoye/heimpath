"""Replace stored filenames of contract analyses with a generic label (GDPR)

Contract-explainer analyses used to store the uploaded filename, which often
contains personal data (names, addresses). New analyses store a generic label;
this rewrites existing rows to the same format.

Revision ID: s8e9f0a1b2c3
Revises: r7d8e9f0a1b2
Create Date: 2026-12-09 20:00:00.000000

"""

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic
revision = "s8e9f0a1b2c3"
down_revision = "r7d8e9f0a1b2"
branch_labels = None
depends_on = None

# Copied (not imported) so the migration stays stable if the app constant changes.
# Must produce the same text as contract_service.build_analysis_label().
LABEL_PREFIX = "Kaufvertrag analysis – "


def upgrade() -> None:
    op.execute(
        sa.text(
            "UPDATE contract_analysis "
            "SET filename = :prefix || to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') "
            # Skip only rows already in the exact generated format, so a legacy
            # filename that merely starts with the prefix is still scrubbed.
            "WHERE filename !~ :label_pattern"
        ).bindparams(
            prefix=LABEL_PREFIX,
            label_pattern="^" + LABEL_PREFIX + r"[0-9]{4}-[0-9]{2}-[0-9]{2}$",
        )
    )


def downgrade() -> None:
    # Irreversible by design: the original filenames are personal data that
    # must not be restored, and they are no longer available.
    pass
