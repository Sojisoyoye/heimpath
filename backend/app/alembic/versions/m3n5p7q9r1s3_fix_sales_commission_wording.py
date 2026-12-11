"""Correct the sales commission wording in seeded content

Revision ID: m3n5p7q9r1s3
Revises: k5m7n9p1q3r5
Create Date: 2026-12-11

The Makler glossary entry and the hidden-costs article called the 50/50
commission split for purchases "Bestellerprinzip for sales". Since December
2020 purchases of apartments and single-family homes follow §§ 656a-656d BGB
(equal split when the agent works for both sides; otherwise the buyer pays at
most half); the Bestellerprinzip applies to rentals. Only rows that still
contain the exact old sentence are changed, so edited content is left alone.
"""

import sqlalchemy as sa
from alembic import op

revision = "m3n5p7q9r1s3"
down_revision = "k5m7n9p1q3r5"
branch_labels = None
depends_on = None

GLOSSARY_OLD = (
    "Since December 2020, the buyer-seller commission split law (Bestellerprinzip for sales) "
    "requires that whoever hires the agent pays at least half the commission. Commission rates "
    "vary by state, typically 3-7% of the purchase price (split between buyer and seller). "
)
GLOSSARY_NEW = (
    "Since December 2020, §§ 656a-656d BGB govern the commission when you buy an apartment "
    "or a single-family home: if the agent works for both buyer and seller, the commission "
    "is split equally; if only the seller hired the agent, the buyer can be asked to pay at "
    "most half, and only once the seller has paid their share. (The Bestellerprinzip, where "
    "whoever hires the agent pays, applies to rentals.) Commission rates vary by state, "
    "typically 3-7% of the purchase price (split between buyer and seller). "
)

ARTICLE_OLD = (
    "Since December 2020, the agent's commission is **split equally** between buyer and "
    "seller (Bestellerprinzip for sales)."
)
ARTICLE_NEW = (
    "Since December 2020, when you buy an apartment or a single-family home through an "
    "agent who works for both sides, the commission is **split equally** between buyer and "
    "seller (§ 656c BGB). The Bestellerprinzip, where whoever hires the agent pays, applies "
    "to rentals."
)

REPLACEMENTS = [
    ("glossary_term", "definition_long", "makler", GLOSSARY_OLD, GLOSSARY_NEW),
    (
        "article",
        "content",
        "hidden-costs-buying-property-germany",
        ARTICLE_OLD,
        ARTICLE_NEW,
    ),
]


def _apply(*, reverse: bool) -> None:
    bind = op.get_bind()
    for table, column, slug, old, new in REPLACEMENTS:
        before, after = (new, old) if reverse else (old, new)
        bind.execute(
            sa.text(
                f"UPDATE {table} SET {column} = replace({column}, :before, :after) "  # noqa: S608 - fixed names
                f"WHERE slug = :slug AND position(:before in {column}) > 0"
            ),
            {"before": before, "after": after, "slug": slug},
        )


def upgrade() -> None:
    _apply(reverse=False)


def downgrade() -> None:
    _apply(reverse=True)
