"""Say apartment instead of flat in saved buying plan steps

Revision ID: c7a8b9c0d1e2
Revises: b6f7a8b9c0d1
Create Date: 2026-12-10

Step and task titles are copied onto each plan when it is created, so plans
made before the wording change still read "flat". Rewrites only the exact
template strings, so user-edited text is left alone.
"""

import sqlalchemy as sa
from alembic import op

revision = "c7a8b9c0d1e2"
down_revision = "b6f7a8b9c0d1"
branch_labels = None
depends_on = None

STEP_TITLES = [("Find and evaluate a flat", "Find and evaluate an apartment")]
STEP_DESCRIPTION_PREFIXES = [("You own the flat once", "You own the apartment once")]
TASK_TITLES = [
    (
        "Shortlist flats on ImmoScout24 or Immowelt",
        "Shortlist apartments on ImmoScout24 or Immowelt",
    ),
    ("Evaluate your favourite flat", "Evaluate your favourite apartment"),
]


def _rewrite(steps, descriptions, tasks) -> None:
    conn = op.get_bind()
    for old, new in steps:
        conn.execute(
            sa.text("UPDATE journey_step SET title = :new WHERE title = :old"),
            {"old": old, "new": new},
        )
    for old, new in descriptions:
        conn.execute(
            sa.text(
                "UPDATE journey_step "
                "SET description = :new || substr(description, :cut) "
                "WHERE description LIKE :pattern"
            ),
            {"new": new, "cut": len(old) + 1, "pattern": f"{old}%"},
        )
    for old, new in tasks:
        conn.execute(
            sa.text("UPDATE journey_task SET title = :new WHERE title = :old"),
            {"old": old, "new": new},
        )


def upgrade() -> None:
    _rewrite(STEP_TITLES, STEP_DESCRIPTION_PREFIXES, TASK_TITLES)


def downgrade() -> None:
    def flip(pairs):
        return [(new, old) for old, new in pairs]

    _rewrite(flip(STEP_TITLES), flip(STEP_DESCRIPTION_PREFIXES), flip(TASK_TITLES))
