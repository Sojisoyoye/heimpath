"""Say apartment instead of flat in the seeded glossary, laws and articles

Revision ID: b9d1f3h5j7l9
Revises: a8c0e2g4i6k8
Create Date: 2026-12-11

The product now says "apartment" for a dwelling. seed_glossary and seed_laws
skip rows that already exist, and the articles are seeded by migrations, so
databases seeded before the wording change still read "flat". Rewrites only
the exact old phrases, so edited content is left alone. Other meanings
("flat rate") are not touched.
"""

import sqlalchemy as sa
from alembic import op

revision = "b9d1f3h5j7l9"
down_revision = "a8c0e2g4i6k8"
branch_labels = None
depends_on = None

# (slug, column, old, new)
GLOSSARY_REPLACEMENTS: list[tuple[str, str, str, str]] = [
    (
        "erbbaurecht",
        "definition_long",
        "you own the building or flat, but",
        "you own the building or apartment, but",
    ),
    (
        "erbbaurecht",
        "definition_long",
        "Leasehold flats are usually cheaper",
        "Leasehold apartments are usually cheaper",
    ),
    (
        "erbbaurecht",
        "example_usage",
        "The flat is cheap because",
        "The apartment is cheap because",
    ),
    (
        "mietspiegel",
        "definition_long",
        "three comparable flats. If a qualified",
        "three comparable apartments. If a qualified",
    ),
]

# (slug, old, new): phrases inside the deep_dive JSON. None of them contains a
# double quote or a backslash, so they read the same in the JSON text.
DEEP_DIVE_REPLACEMENTS: list[tuple[str, str, str]] = [
    (
        "erbbaurecht",
        "A 70 m² flat is listed at €280,000, about 25% below similar flats nearby.",
        "A 70 m² apartment is listed at €280,000, about 25% below similar apartments "
        "nearby.",
    ),
    (
        "erbbaurecht",
        "will make the flat harder to sell",
        "will make the apartment harder to sell",
    ),
    (
        "erbbaurecht",
        "Selling, letting or mortgaging the flat often needs",
        "Selling, letting or mortgaging the apartment often needs",
    ),
    (
        "sonderumlage",
        "Your flat has 85/1,000 co-ownership shares",
        "Your apartment has 85/1,000 co-ownership shares",
    ),
    (
        "eigenbedarf",
        "You buy a tenanted flat to live in.",
        "You buy a tenanted apartment to live in.",
    ),
    (
        "eigenbedarf",
        "If the flat was converted into a condominium",
        "If the apartment was converted into a condominium",
    ),
    (
        "eigenbedarf",
        "and when was the flat first sold?",
        "and when was the apartment first sold?",
    ),
    (
        "vorfaelligkeitsentschaedigung",
        "relocated abroad and sell the flat.",
        "relocated abroad and sell the apartment.",
    ),
    (
        "hausgeld",
        "A 75 m² flat has a Hausgeld",
        "A 75 m² apartment has a Hausgeld",
    ),
    (
        "teilungserklaerung",
        "A ground-floor flat is advertised",
        "A ground-floor apartment is advertised",
    ),
    (
        "teilungserklaerung",
        "exclusive-use right for the flat, so",
        "exclusive-use right for the apartment, so",
    ),
    (
        "teilungserklaerung",
        "Which exclusive-use rights belong to the flat (garden",
        "Which exclusive-use rights belong to the apartment (garden",
    ),
    (
        "teilungserklaerung",
        "using the flat as an office?",
        "using the apartment as an office?",
    ),
    (
        "teilungserklaerung",
        "Does the flat as it exists today",
        "Does the apartment as it exists today",
    ),
]

# (citation, column, old, new)
LAW_REPLACEMENTS: list[tuple[str, str, str, str]] = [
    (
        "§ 558 BGB",
        "detailed_explanation",
        "three comparable flats; if a qualified",
        "three comparable apartments; if a qualified",
    ),
]

# (slug, column, old, new)
ARTICLE_REPLACEMENTS: list[tuple[str, str, str, str]] = [
    (
        "tenant-rights-landlord-obligations",
        "content",
        "New-build flats first let after",
        "New-build apartments first let after",
    ),
    (
        "energy-efficiency-requirements-buildings",
        "content",
        "Houses with up to two flats where the owner",
        "Houses with up to two apartments where the owner",
    ),
]


def _replace(
    table: str, key_column: str, key: str, column: str, before: str, after: str
) -> None:
    op.get_bind().execute(
        sa.text(
            f"UPDATE {table} SET {column} = replace({column}, :before, :after) "  # noqa: S608 - fixed names
            f"WHERE {key_column} = :key AND position(:before in {column}) > 0"
        ),
        {"before": before, "after": after, "key": key},
    )


def _replace_deep_dive(slug: str, before: str, after: str) -> None:
    op.get_bind().execute(
        sa.text(
            "UPDATE glossary_term "
            "SET deep_dive = CAST(replace(CAST(deep_dive AS text), :before, :after) "
            "AS jsonb) "
            "WHERE slug = :slug AND position(:before in CAST(deep_dive AS text)) > 0"
        ),
        {"before": before, "after": after, "slug": slug},
    )


def _replace_text(*, reverse: bool) -> None:
    for slug, column, old, new in GLOSSARY_REPLACEMENTS:
        before, after = (new, old) if reverse else (old, new)
        _replace("glossary_term", "slug", slug, column, before, after)
    for slug, old, new in DEEP_DIVE_REPLACEMENTS:
        before, after = (new, old) if reverse else (old, new)
        _replace_deep_dive(slug, before, after)
    for citation, column, old, new in LAW_REPLACEMENTS:
        before, after = (new, old) if reverse else (old, new)
        _replace("law", "citation", citation, column, before, after)
    for slug, column, old, new in ARTICLE_REPLACEMENTS:
        before, after = (new, old) if reverse else (old, new)
        _replace("article", "slug", slug, column, before, after)


def upgrade() -> None:
    _replace_text(reverse=False)


def downgrade() -> None:
    _replace_text(reverse=True)
