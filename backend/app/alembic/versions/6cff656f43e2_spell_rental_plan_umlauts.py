"""Spell the German words in saved rental plans with their umlauts (#323)

Revision ID: 6cff656f43e2
Revises: b9d1f3h5j7l9
Create Date: 2026-12-11

The English rental catalogue wrote German terms without umlauts
("Schonheitsreparaturen", "Burgeramt", ...). The catalogue is fixed; this
brings saved rental plans in line. Plans store their English text, and
English readers see that saved text, so without this they would keep the old
spelling. Only text that is still exactly the old template text changes.

Readers in other languages are unaffected either way: their text is looked up
by content_key and task_key, never by the English title.
"""

import json

import sqlalchemy as sa
from alembic import op

revision = "6cff656f43e2"
down_revision = "b9d1f3h5j7l9"
branch_labels = None
depends_on = None

# (step content_key, column, old text, new text)
STEP_TEXT: list[tuple[str, str, str, str]] = [
    (
        "rental_handover",
        "title",
        "Complete Wohnungsubergabe",
        "Complete Wohnungsübergabe",
    ),
    (
        "rental_handover",
        "description",
        "Conduct the apartment handover with the landlord. Document everything "
        "in the Ubergabeprotokoll.",
        "Conduct the apartment handover with the landlord. Document everything "
        "in the Übergabeprotokoll.",
    ),
    (
        "rental_registration_utilities",
        "description",
        "Register your new address at the Burgeramt and set up utilities, "
        "internet, and GEZ.",
        "Register your new address at the Bürgeramt and set up utilities, "
        "internet, and GEZ.",
    ),
]

# (step content_key, task_key, old title, new title)
TASK_TITLES: list[tuple[str, str, str, str]] = [
    (
        "rental_contract_review",
        "check_schoenheitsreparaturen",
        "Check Schonheitsreparaturen (cosmetic repair) clauses",
        "Check Schönheitsreparaturen (cosmetic repair) clauses",
    ),
    (
        "rental_contract_review",
        "understand_notice_period",
        "Understand notice period (Kundigungsfrist) — typically 3 months",
        "Understand notice period (Kündigungsfrist) — typically 3 months",
    ),
    (
        "rental_negotiate",
        "remove_unfair_clauses",
        "Request removal of unfair Schonheitsreparaturen clauses if present",
        "Request removal of unfair Schönheitsreparaturen clauses if present",
    ),
    (
        "rental_handover",
        "sign_uebergabeprotokoll",
        "Complete and sign the Ubergabeprotokoll (handover protocol)",
        "Complete and sign the Übergabeprotokoll (handover protocol)",
    ),
    (
        "rental_registration_utilities",
        "register_address",
        "Register at Burgeramt (Anmeldung) within 14 days of moving in",
        "Register at Bürgeramt (Anmeldung) within 14 days of moving in",
    ),
    (
        "rental_registration_utilities",
        "get_wohnungsgeberbestaetigung",
        "Get Wohnungsgeberbestatigung (landlord confirmation) for registration",
        "Get Wohnungsgeberbestätigung (landlord confirmation) for registration",
    ),
]

# The contract review step's law references, as saved.
LAWS_KEY = "rental_contract_review"
OLD_LAWS = ["BGB §535-548 (Mietvertrag)", "BGB §573-574c (Kundigung)"]
NEW_LAWS = ["BGB §535-548 (Mietvertrag)", "BGB §573-574c (Kündigung)"]

_RENTAL_STEP = """
      journey_step.journey_id = j.id
      AND j.journey_type = 'rental'
      AND journey_step.content_key = :content_key
"""

_SET_LAWS = sa.text(
    "UPDATE journey_step SET related_laws = CAST(:new AS JSONB)"
    " FROM journey j WHERE"
    + _RENTAL_STEP
    + " AND journey_step.related_laws = CAST(:old AS JSONB)"
)

_SET_TASK_TITLE = sa.text(
    """
    UPDATE journey_task SET title = :new
    FROM journey_step s, journey j
    WHERE journey_task.step_id = s.id
      AND s.journey_id = j.id
      AND j.journey_type = 'rental'
      AND s.content_key = :content_key
      AND journey_task.task_key = :key
      AND journey_task.title = :old
    """
)


_SET_STEP_TEXT: dict[str, sa.TextClause] = {
    "title": sa.text(
        "UPDATE journey_step SET title = :new FROM journey j WHERE"
        + _RENTAL_STEP
        + " AND journey_step.title = :old"
    ),
    "description": sa.text(
        "UPDATE journey_step SET description = :new FROM journey j WHERE"
        + _RENTAL_STEP
        + " AND journey_step.description = :old"
    ),
}


def _apply(forward: bool) -> None:
    conn = op.get_bind()

    def pair(old: str, new: str) -> dict[str, str]:
        return {"old": old, "new": new} if forward else {"old": new, "new": old}

    for content_key, column, old, new in STEP_TEXT:
        conn.execute(
            _SET_STEP_TEXT[column], {"content_key": content_key, **pair(old, new)}
        )
    for content_key, key, old, new in TASK_TITLES:
        conn.execute(
            _SET_TASK_TITLE,
            {"content_key": content_key, "key": key, **pair(old, new)},
        )
    conn.execute(
        _SET_LAWS,
        {"content_key": LAWS_KEY, **pair(json.dumps(OLD_LAWS), json.dumps(NEW_LAWS))},
    )


def upgrade() -> None:
    _apply(forward=True)


def downgrade() -> None:
    _apply(forward=False)
