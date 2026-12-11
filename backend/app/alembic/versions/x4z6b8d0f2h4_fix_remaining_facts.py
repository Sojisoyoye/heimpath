"""Correct the remaining unconfirmed facts in the seeded content

Revision ID: x4z6b8d0f2h4
Revises: u7w9y1a3c5e7
Create Date: 2026-12-11

Articles (seeded by k2g3h4i5j6k7, last changed by r5t7v9x1z3b5): the building
energy law (GEG) has been called the Gebaeudemodernisierungsgesetz (GModG)
since 29 July 2026, and the reform abolished the duty to replace certain oil and
gas boilers after 30 years; the retrofit duties for top floor ceilings and pipes
remain.

Laws (seeded by app/seed_laws.py, which skips existing rows): § 34c GewO does
not require estate agents to hold professional indemnity insurance (only
residential property managers), and the agents' continuing education duty was
abolished on 24 July 2026.

Glossary (deep dive seeded by app/seed_glossary_deep_dives.py): the Sonderumlage
risk no longer says the GEG pushes owners' associations to replace old heating.

Only rows that still contain the exact old text are changed, so edited content
is left alone.
"""

import json

import sqlalchemy as sa
from alembic import op

revision = "x4z6b8d0f2h4"
down_revision = "u7w9y1a3c5e7"
branch_labels = None
depends_on = None

# (slug, column, old, new)
ARTICLE_REPLACEMENTS: list[tuple[str, str, str, str]] = [
    (
        "renovation-costs-budgeting-guide",
        "content",
        "Germany has energy efficiency standards for buildings (GEG - "
        "Gebaeudeenergiegesetz, reformed in 2026 as the Gebaeudemodernisierungsgesetz). "
        "After buying an older house, you may be required to:\n\n- Insulate an uninsulated, "
        "accessible top floor ceiling (or the roof above it)\n- Insulate exposed heating "
        "and hot water pipes in unheated rooms\n- Check whether the old boiler has to be "
        "replaced: earlier rules required replacing certain constant-temperature boilers "
        "(Konstanttemperaturkessel) after 30 years, with exemptions; ask an energy advisor "
        "(Energieberater) which rules apply today",
        "Germany has energy efficiency standards for buildings. The former Building Energy "
        "Act (GEG - Gebaeudeenergiegesetz) was reformed in 2026 and has been called the "
        "Gebaeudemodernisierungsgesetz (GModG) since 29 July 2026. After buying an older "
        "house, you may be required to:\n\n- Insulate an uninsulated, accessible top floor "
        "ceiling (or the roof above it)\n- Insulate exposed heating and hot water pipes in "
        "unheated rooms\n\nThe reform abolished the old duty to replace certain oil and gas "
        "boilers after 30 years, so a working heating system does not have to be replaced "
        "just because of its age.",
    ),
    (
        "energy-efficiency-requirements-buildings",
        "content",
        "The Gebaeudeenergiegesetz (GEG) - Building Energy Act - is Germany's primary "
        "legislation governing energy efficiency in buildings. It significantly impacts",
        "The Gebaeudeenergiegesetz (GEG) - Building Energy Act - is Germany's primary "
        "legislation governing energy efficiency in buildings. Since its 2026 reform, in "
        "force since 29 July 2026, it is called the Gebaeudemodernisierungsgesetz (GModG). It "
        "significantly impacts",
    ),
    (
        "energy-efficiency-requirements-buildings",
        "content",
        "- **Old boilers**: Earlier GEG rules required replacing certain constant-temperature "
        "boilers (Konstanttemperaturkessel) after 30 years; low-temperature and condensing "
        "boilers were exempt. The law was reformed in 2026 (Gebaeudemodernisierungsgesetz), "
        "so check with an energy advisor (Energieberater) which duties apply today\n",
        "- **Old boilers**: The 2026 reform (Gebaeudemodernisierungsgesetz, GModG) abolished "
        "the former duty to replace certain oil and gas boilers after 30 years. A working "
        "heating system does not have to be replaced just because of its age\n",
    ),
]

# (citation, column, old, new)
LAW_REPLACEMENTS: list[tuple[str, str, str, str]] = [
    (
        "§ 34c GewO",
        "detailed_explanation",
        "The license requires: a clean criminal record (polizeiliches Führungszeugnis), no "
        "insolvency proceedings, adequate professional indemnity insurance, and proof of "
        "financial stability. Since 2018, licensed agents must also complete 20 hours of "
        "continuing education every three years (Weiterbildungspflicht).",
        "The license requires a clean criminal record (polizeiliches Führungszeugnis), no "
        "insolvency proceedings and proof of financial stability. Unlike residential "
        "property managers (Wohnimmobilienverwalter), estate agents do not have to prove "
        "professional indemnity insurance. The continuing education duty for agents "
        "introduced in 2018 (20 hours every three years) was abolished on 24 July 2026; it "
        "still applies to residential property managers.",
    ),
    (
        "§ 34c GewO",
        "real_world_example",
        "This protects her from dealing with unlicensed operators who may not carry "
        "professional indemnity insurance.",
        "This protects her from dealing with unlicensed operators whose reliability and "
        "finances no authority has checked.",
    ),
    (
        "§ 34c GewO",
        "buyer_implications",
        "This ensures professional accountability and insurance coverage.",
        "This ensures that the authority has checked the agent's reliability and finances.",
    ),
]

# (slug, old risk, new risk): whole items of the glossary deep dive's risks list
DEEP_DIVE_RISK_REPLACEMENTS: list[tuple[str, str, str]] = [
    (
        "sonderumlage",
        "Older buildings often face roof, façade, window or heating work; the Building "
        "Energy Act (GEG) is pushing many associations to replace old heating systems.",
        "Older buildings often face roof, façade, window or heating work, and replacing an "
        "old heating system is one of the larger costs.",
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


def _replace_deep_dive_risks(*, reverse: bool) -> None:
    bind = op.get_bind()
    for slug, old, new in DEEP_DIVE_RISK_REPLACEMENTS:
        before, after = (new, old) if reverse else (old, new)
        row = bind.execute(
            sa.text("SELECT deep_dive FROM glossary_term WHERE slug = :slug"),
            {"slug": slug},
        ).first()
        if row is None or not isinstance(row[0], dict):
            continue
        risks = row[0].get("risks")
        if not isinstance(risks, list) or before not in risks:
            continue
        deep_dive = {
            **row[0],
            "risks": [after if item == before else item for item in risks],
        }
        bind.execute(
            sa.text(
                "UPDATE glossary_term SET deep_dive = CAST(:deep_dive AS jsonb) "
                "WHERE slug = :slug"
            ),
            {"deep_dive": json.dumps(deep_dive, ensure_ascii=False), "slug": slug},
        )


def _replace_text(*, reverse: bool) -> None:
    for slug, column, old, new in ARTICLE_REPLACEMENTS:
        before, after = (new, old) if reverse else (old, new)
        _replace("article", "slug", slug, column, before, after)
    for citation, column, old, new in LAW_REPLACEMENTS:
        before, after = (new, old) if reverse else (old, new)
        _replace("law", "citation", citation, column, before, after)
    _replace_deep_dive_risks(reverse=reverse)


def upgrade() -> None:
    _replace_text(reverse=False)


def downgrade() -> None:
    _replace_text(reverse=True)
