"""Point old "evaluation saved" notifications at the saved properties

Revision ID: e9c0d1e2f3a4
Revises: d8b9c0d1e2f3
Create Date: 2026-12-10

These notifications linked to /evaluate, which opens an empty form. New ones
link to the saved evaluation; old ones don't record which evaluation they
were for, so they open the "Your properties" list instead.
"""

import sqlalchemy as sa
from alembic import op

revision = "e9c0d1e2f3a4"
down_revision = "d8b9c0d1e2f3"
branch_labels = None
depends_on = None

TITLE = "Property Evaluation Saved"


def _relink(old: str, new: str) -> None:
    op.get_bind().execute(
        sa.text(
            "UPDATE notification SET action_url = :new "
            "WHERE action_url = :old AND title = :title"
        ),
        {"old": old, "new": new, "title": TITLE},
    )


def upgrade() -> None:
    _relink("/evaluate", "/dashboard")


def downgrade() -> None:
    _relink("/dashboard", "/evaluate")
