"""Correct factual errors in the seeded glossary terms

Revision ID: p4r6t8v1x3z5
Revises: m3n5p7q9r1s3
Create Date: 2026-12-11

Fixes in the English glossary: Staffelmiete (steps in euro, Mietpreisbremse on
every step), Eigenkapital (example arithmetic), Maklerprovision (§§ 656a-656d
BGB), Grunderwerbsteuer (financing of buying costs), BGB (1896/1900),
Mietspiegel (one of several ways to justify a rent increase), Schufa (no fixed
0-100 scale), Einfamilienhaus (not only detached houses) and Grundbuch
(Bestandsverzeichnis plus three Abteilungen). Also renames the Exposé term's
slug from "expos" to "expose", which the related terms already link to.

Only rows that still contain the exact old text are changed, so edited content
is left alone.
"""

import sqlalchemy as sa
from alembic import op

revision = "p4r6t8v1x3z5"
down_revision = "m3n5p7q9r1s3"
branch_labels = None
depends_on = None

# (slug, column, old, new)
REPLACEMENTS: list[tuple[str, str, str, str]] = [
    (
        "staffelmiete",
        "definition_long",
        "The increases are specified as fixed amounts or percentages at defined intervals "
        "(usually annually).",
        "The steps are set at defined intervals (usually annually) and must be stated as euro "
        "amounts, either the new rent or the increase, not as percentages (§ 557a BGB).",
    ),
    (
        "staffelmiete",
        "definition_long",
        "The Mietpreisbremse applies to the starting rent but not to the pre-agreed steps.",
        "Where the Mietpreisbremse applies, it covers every step, not only the starting rent: "
        "each step is checked against the local comparative rent when it takes effect "
        "(§ 557a Abs. 4 BGB).",
    ),
    (
        "eigenkapital",
        "example_usage",
        "We had €100,000 in Eigenkapital — enough to cover the 20% down payment plus all "
        "Nebenkosten for our €400,000 apartment.",
        "For our €400,000 apartment we needed about €120,000 in Eigenkapital: €80,000 for the "
        "20% down payment plus about €40,000 (roughly 10%) for the Nebenkosten.",
    ),
    (
        "maklerprovision",
        "definition_long",
        "Since December 2020, the law requires that whoever hired the agent pays at least half "
        "the commission for residential properties.",
        "Since December 2020, §§ 656a-656d BGB govern the commission when a consumer buys an "
        "apartment or a single-family home: if the agent works for both buyer and seller, the "
        "commission is split equally; if only the seller hired the agent, the buyer can be "
        "asked to pay at most half, and only once the seller has paid their share. (The "
        "Bestellerprinzip, where whoever hires the agent pays, applies to rentals.)",
    ),
    (
        "grunderwerbsteuer",
        "definition_long",
        "This tax cannot be financed through a mortgage — it must come from the buyer's own "
        "funds.",
        "Banks usually expect the buying costs, including the Grunderwerbsteuer, to come from "
        "your own funds; some lenders finance up to 110% of the price including buying costs, "
        "at higher interest rates.",
    ),
    (
        "bgb",
        "definition_long",
        "Germany's civil code, enacted in 1900.",
        "Germany's civil code, enacted in 1896 and in force since 1 January 1900.",
    ),
    (
        "mietspiegel",
        "definition_long",
        "Landlords must reference it when requesting rent increases, and it is central to "
        "Mietpreisbremse enforcement.",
        "It is central to Mietpreisbremse enforcement and is one of the ways a landlord can "
        "justify a rent increase up to the local comparative rent; § 558a BGB also allows a "
        "rent database (Mietdatenbank), an expert opinion or three comparable flats. If a "
        "qualified Mietspiegel exists, the landlord must also state its figures in the rent "
        "increase request.",
    ),
    (
        "schufa",
        "definition_long",
        "Your Schufa score ranges from 0 to 100, with higher scores indicating better "
        "creditworthiness.",
        "Your Schufa score is a probability-based estimate of how reliably you will repay; "
        "its scale depends on the score version, and a higher score indicates better "
        "creditworthiness.",
    ),
    (
        "schufa",
        "example_usage",
        "our score of 97 helped secure favorable terms.",
        "our good score helped secure favorable terms.",
    ),
    (
        "einfamilienhaus",
        "definition_short",
        "A detached house designed for one family, standing on its own plot of land.",
        "A house designed for one household, standing on its own plot of land.",
    ),
    (
        "einfamilienhaus",
        "definition_long",
        "An Einfamilienhaus (EFH) is a standalone, detached house intended for a single family.",
        "An Einfamilienhaus (EFH) is a house intended for a single household, whether it "
        "stands alone or is joined to a neighbouring house.",
    ),
    (
        "grundbuch",
        "definition_long",
        "The Grundbuch is divided into three sections (Abteilungen): Abteilung I lists",
        "Besides the inventory of the property (Bestandsverzeichnis), the Grundbuch has three "
        "sections (Abteilungen): Abteilung I lists",
    ),
]

OLD_EXPOSE_SLUG = "expos"
NEW_EXPOSE_SLUG = "expose"


def _replace_text(*, reverse: bool) -> None:
    bind = op.get_bind()
    for slug, column, old, new in REPLACEMENTS:
        before, after = (new, old) if reverse else (old, new)
        bind.execute(
            sa.text(
                f"UPDATE glossary_term SET {column} = replace({column}, :before, :after) "  # noqa: S608 - fixed names
                f"WHERE slug = :slug AND position(:before in {column}) > 0"
            ),
            {"before": before, "after": after, "slug": slug},
        )


def _rename_slug(before: str, after: str) -> None:
    # Skip when the target slug exists already (e.g. created by a newer seed).
    op.get_bind().execute(
        sa.text(
            "UPDATE glossary_term SET slug = :after WHERE slug = :before "
            "AND NOT EXISTS (SELECT 1 FROM glossary_term WHERE slug = :after)"
        ),
        {"before": before, "after": after},
    )


def upgrade() -> None:
    _rename_slug(OLD_EXPOSE_SLUG, NEW_EXPOSE_SLUG)
    _replace_text(reverse=False)


def downgrade() -> None:
    _replace_text(reverse=True)
    _rename_slug(NEW_EXPOSE_SLUG, OLD_EXPOSE_SLUG)
