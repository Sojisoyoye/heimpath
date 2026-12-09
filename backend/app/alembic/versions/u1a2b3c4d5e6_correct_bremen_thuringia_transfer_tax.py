"""Correct Bremen and Thuringia transfer tax rates in seeded law data

Bremen raised its Grunderwerbsteuer to 5.5% on 1 July 2025 and Thuringia cut
its rate to 5.0% on 1 January 2024. seed_laws only inserts missing rows, so
existing databases need the stored values corrected.

Revision ID: u1a2b3c4d5e6
Revises: s8e9f0a1b2c3
Create Date: 2026-12-09
"""

import sqlalchemy as sa
from alembic import op

revision = "u1a2b3c4d5e6"
down_revision = "s8e9f0a1b2c3"
branch_labels = None
depends_on = None

_OLD_RANGE = "Schleswig-Holstein, and Thüringen."
_NEW_RANGE = "and Schleswig-Holstein."

_CORRECTIONS = {
    "HB": (
        (
            "5.0%",
            "Bremen applies a transfer tax rate of 5.0%, effective since January 2014.",
        ),
        (
            "5.5%",
            "Bremen applies a transfer tax rate of 5.5%, effective since July 2025 (previously 5.0%).",
        ),
    ),
    "TH": (
        (
            "6.5%",
            "Thuringia applies the maximum transfer tax rate of 6.5%, effective since January 2017.",
        ),
        (
            "5.0%",
            "Thuringia applies a transfer tax rate of 5.0%, effective since January 2024 (previously 6.5%).",
        ),
    ),
}

_UPDATE_VARIATION = sa.text(
    "UPDATE state_variation SET variation_value = :value, "
    "variation_description = :description "
    "WHERE state_code = :code AND variation_value = :old_value "
    "AND variation_title LIKE 'Real Estate Transfer Tax Rate%'"
)

_UPDATE_RANGE = sa.text(
    "UPDATE law SET detailed_explanation = "
    "REPLACE(detailed_explanation, :old, :new) "
    "WHERE detailed_explanation LIKE :pattern"
)


def _apply(direction: str) -> None:
    conn = op.get_bind()
    for code, (old, new) in _CORRECTIONS.items():
        src, dst = (old, new) if direction == "up" else (new, old)
        conn.execute(
            _UPDATE_VARIATION,
            {
                "code": code,
                "old_value": src[0],
                "value": dst[0],
                "description": dst[1],
            },
        )
    old_text, new_text = (
        (_OLD_RANGE, _NEW_RANGE) if direction == "up" else (_NEW_RANGE, _OLD_RANGE)
    )
    conn.execute(
        _UPDATE_RANGE,
        {"old": old_text, "new": new_text, "pattern": f"%{old_text}%"},
    )


def upgrade() -> None:
    _apply("up")


def downgrade() -> None:
    _apply("down")
