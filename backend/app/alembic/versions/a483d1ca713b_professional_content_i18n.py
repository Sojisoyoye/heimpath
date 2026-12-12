"""Professionals in German: translation cache, German bio, language codes (#323)

Revision ID: a483d1ca713b
Revises: 6cff656f43e2
Create Date: 2026-12-12

- content_translation: machine translations of bios and reviews, one row per
  (source type, source id, target language, source text hash).
- professional.description_de: an optional German bio the professional
  provides; it is shown to German readers instead of a machine translation.
- professional.languages: the free-text list ("German, English, Hindi")
  becomes a JSONB list of ISO 639-1 codes (["de", "en", "hi"]). Names the
  mapping below does not know are kept as written and logged.

The name mapping is copied here on purpose so this migration keeps working
whatever app/core/spoken_languages.py says later.
"""

import json
import logging
import re

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "a483d1ca713b"
down_revision = "6cff656f43e2"
branch_labels = None
depends_on = None

logger = logging.getLogger("alembic.runtime.migration")

# Lower-case English and German language names -> ISO 639-1 code.
NAME_TO_CODE: dict[str, str] = {
    "german": "de",
    "deutsch": "de",
    "english": "en",
    "englisch": "en",
    "french": "fr",
    "französisch": "fr",
    "spanish": "es",
    "spanisch": "es",
    "italian": "it",
    "italienisch": "it",
    "portuguese": "pt",
    "portugiesisch": "pt",
    "dutch": "nl",
    "niederländisch": "nl",
    "polish": "pl",
    "polnisch": "pl",
    "czech": "cs",
    "tschechisch": "cs",
    "slovak": "sk",
    "slowakisch": "sk",
    "hungarian": "hu",
    "ungarisch": "hu",
    "romanian": "ro",
    "rumänisch": "ro",
    "bulgarian": "bg",
    "bulgarisch": "bg",
    "croatian": "hr",
    "kroatisch": "hr",
    "serbian": "sr",
    "serbisch": "sr",
    "albanian": "sq",
    "albanisch": "sq",
    "greek": "el",
    "griechisch": "el",
    "russian": "ru",
    "russisch": "ru",
    "ukrainian": "uk",
    "ukrainisch": "uk",
    "turkish": "tr",
    "türkisch": "tr",
    "arabic": "ar",
    "arabisch": "ar",
    "hebrew": "he",
    "hebräisch": "he",
    "persian": "fa",
    "farsi": "fa",
    "persisch": "fa",
    "hindi": "hi",
    "urdu": "ur",
    "bengali": "bn",
    "bengalisch": "bn",
    "chinese": "zh",
    "chinesisch": "zh",
    "mandarin": "zh",
    "japanese": "ja",
    "japanisch": "ja",
    "korean": "ko",
    "koreanisch": "ko",
    "vietnamese": "vi",
    "vietnamesisch": "vi",
    "thai": "th",
    "thailändisch": "th",
    "indonesian": "id",
    "indonesisch": "id",
    "swedish": "sv",
    "schwedisch": "sv",
    "danish": "da",
    "dänisch": "da",
    "norwegian": "no",
    "norwegisch": "no",
    "finnish": "fi",
    "finnisch": "fi",
}
CODES = set(NAME_TO_CODE.values())

# Code -> English name, for the downgrade.
CODE_TO_NAME: dict[str, str] = {}
for _name, _code in NAME_TO_CODE.items():
    CODE_TO_NAME.setdefault(_code, _name.capitalize())

_SEPARATORS = re.compile(r"\s*(?:,|;|/|&|\+|\band\b|\bund\b)\s*", re.IGNORECASE)


def parse_languages(text: str | None) -> tuple[list[str], list[str]]:
    """Codes for a free-text language list, and the values left unmapped.

    Unknown values stay in the list as written, in their place.
    """
    result: list[str] = []
    unknown: list[str] = []
    for part in _SEPARATORS.split(text or ""):
        value = part.strip()
        if not value:
            continue
        key = value.lower()
        code = key if key in CODES else NAME_TO_CODE.get(key)
        if code is None:
            unknown.append(value)
            code = value
        if code not in result:
            result.append(code)
    return result, unknown


def format_languages(codes: list[str] | None) -> str:
    """The old free-text form of a code list ("German, English")."""
    return ", ".join(CODE_TO_NAME.get(code, code) for code in codes or [])


def upgrade() -> None:
    op.create_table(
        "content_translation",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("source_type", sa.String(length=50), nullable=False),
        sa.Column("source_id", sa.UUID(), nullable=False),
        sa.Column("target_language", sa.String(length=8), nullable=False),
        sa.Column("source_hash", sa.String(length=64), nullable=False),
        sa.Column("source_language", sa.String(length=8), nullable=True),
        sa.Column("translated_text", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "source_type",
            "source_id",
            "target_language",
            "source_hash",
            name="uq_content_translation_source",
        ),
    )

    op.add_column("professional", sa.Column("description_de", sa.Text()))

    op.add_column(
        "professional",
        sa.Column("language_codes", postgresql.JSONB(), nullable=True),
    )
    conn = op.get_bind()
    rows = conn.execute(sa.text("SELECT id, languages FROM professional")).all()
    for professional_id, text in rows:
        codes, unknown = parse_languages(text)
        if unknown:
            logger.warning(
                "professional %s: kept unknown languages as written: %s",
                professional_id,
                ", ".join(unknown),
            )
        conn.execute(
            sa.text(
                "UPDATE professional SET language_codes = CAST(:codes AS jsonb) "
                "WHERE id = :id"
            ),
            {"codes": json.dumps(codes), "id": professional_id},
        )
    op.drop_column("professional", "languages")
    op.alter_column(
        "professional",
        "language_codes",
        new_column_name="languages",
        nullable=False,
        server_default=sa.text("'[]'::jsonb"),
    )


def downgrade() -> None:
    op.add_column(
        "professional",
        sa.Column("language_text", sa.String(length=500), nullable=True),
    )
    conn = op.get_bind()
    rows = conn.execute(sa.text("SELECT id, languages FROM professional")).all()
    for professional_id, codes in rows:
        conn.execute(
            sa.text("UPDATE professional SET language_text = :text WHERE id = :id"),
            {"text": format_languages(codes)[:500], "id": professional_id},
        )
    op.drop_column("professional", "languages")
    op.alter_column(
        "professional",
        "language_text",
        new_column_name="languages",
        nullable=False,
    )

    op.drop_column("professional", "description_de")
    op.drop_table("content_translation")
