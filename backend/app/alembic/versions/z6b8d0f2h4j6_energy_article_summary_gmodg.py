"""Name the GModG in the energy article's meta description and excerpt

Revision ID: z6b8d0f2h4j6
Revises: y5a7c9e1g3i5
Create Date: 2026-12-11

The article "energy-efficiency-requirements-buildings" (seeded by k2g3h4i5j6k7)
says in its text that the building energy law has been called the
Gebaeudemodernisierungsgesetz (GModG) since 29 July 2026 (x4z6b8d0f2h4), but
its meta description and excerpt, shown in search results and article lists,
still introduce it only as the GEG. They now say so too.

Only rows that still hold the exact old text are changed, so edited content is
left alone. Downgrade restores the old text where the new text is unchanged.
"""

import sqlalchemy as sa
from alembic import op

revision = "z6b8d0f2h4j6"
down_revision = "y5a7c9e1g3i5"
branch_labels = None
depends_on = None

SLUG = "energy-efficiency-requirements-buildings"

# (column, old, new): whole values
ARTICLE_UPDATES: list[tuple[str, str, str]] = [
    (
        "meta_description",
        "Understanding Germany's Building Energy Act (GEG) and what it means for "
        "property buyers and renovators.",
        "Germany's Building Energy Act (GEG), since 29 July 2026 the "
        "Gebaeudemodernisierungsgesetz (GModG), and what it means for property "
        "buyers and renovators.",
    ),
    (
        "excerpt",
        "Germany's Building Energy Act (GEG) sets strict requirements for building "
        "energy performance. Here's what property buyers need to know.",
        "Germany's Building Energy Act (GEG), called the Gebaeudemodernisierungsgesetz "
        "(GModG) since 29 July 2026, sets strict requirements for building energy "
        "performance. Here's what property buyers need to know.",
    ),
]


def _set(column: str, before: str, after: str) -> None:
    op.get_bind().execute(
        sa.text(
            f"UPDATE article SET {column} = :after "  # noqa: S608 - fixed names
            f"WHERE slug = :slug AND {column} = :before"
        ),
        {"before": before, "after": after, "slug": SLUG},
    )


def upgrade() -> None:
    for column, old, new in ARTICLE_UPDATES:
        _set(column, old, new)


def downgrade() -> None:
    for column, old, new in ARTICLE_UPDATES:
        _set(column, new, old)
