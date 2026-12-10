"""Give saved v3 buying-plan tasks their task_key (#323)

Revision ID: k5m7n9p1q3r5
Revises: a7c3e9f1b2d4
Create Date: 2026-12-10

The API now shows plan steps and tasks in the reader's language, looking the
text up by step content_key and task task_key. New v3 plans store a task_key
on every task; tasks saved earlier only have one for "run_evaluation". This
fills in the key for tasks of v3 buying plans whose title is still the exact
template title (in "apartment" or "property" wording), so anything else is
left alone. Legacy v1/v2 plans get keys when they are moved onto v3.
"""

import sqlalchemy as sa
from alembic import op

revision = "k5m7n9p1q3r5"
down_revision = "a7c3e9f1b2d4"
branch_labels = None
depends_on = None

# (step content_key, task_key, template titles) as of this revision.
TASKS: list[tuple[str, str, tuple[str, ...]]] = [
    ("total_cost", "calculate_total_cost", ("Calculate your total buying cost",)),
    ("total_cost", "set_aside_savings", ("Set aside savings for the buying costs",)),
    ("financing_ready", "check_borrowing", ("Check how much you can borrow",)),
    (
        "financing_ready",
        "gather_documents",
        ("Gather payslips, bank statements and your SCHUFA report",),
    ),
    (
        "financing_ready",
        "get_financing_confirmation",
        ("Get a written financing confirmation (Finanzierungsbestätigung)",),
    ),
    (
        "funds_ready",
        "get_proof_of_funds",
        ("Get a proof-of-funds letter from your bank",),
    ),
    (
        "funds_ready",
        "plan_funds_transfer",
        ("Plan the transfer to a German bank account",),
    ),
    (
        "find_and_evaluate",
        "shortlist_listings",
        (
            "Shortlist apartments on ImmoScout24 or Immowelt",
            "Shortlist properties on ImmoScout24 or Immowelt",
        ),
    ),
    (
        "find_and_evaluate",
        "run_evaluation",
        ("Evaluate your favourite apartment", "Evaluate your favourite property"),
    ),
    (
        "find_and_evaluate",
        "check_mietspiegel",
        ("Check the rent you can charge (Mietspiegel)",),
    ),
    (
        "paperwork_and_offer",
        "read_grundbuch_energieausweis",
        ("Read the Grundbuchauszug and the Energieausweis",),
    ),
    (
        "paperwork_and_offer",
        "read_teilungserklaerung",
        ("Read the Teilungserklärung and the last owners' meeting minutes",),
    ),
    ("paperwork_and_offer", "send_offer", ("Send a written offer (Kaufangebot)",)),
    (
        "notary_contract",
        "read_draft_contract",
        ("Read the draft Kaufvertrag and send your questions to the notary",),
    ),
    (
        "notary_contract",
        "get_binding_loan_offer",
        ("Get the binding loan offer before you sign",),
    ),
    ("notary_contract", "sign_contract", ("Sign the Kaufvertrag at the notary",)),
    (
        "payment_transfer",
        "pay_transfer_tax",
        ("Pay the Grunderwerbsteuer when the tax office's bill arrives",),
    ),
    (
        "payment_transfer",
        "pay_purchase_price",
        ("Pay the purchase price after the notary's payment request",),
    ),
    (
        "keys_registration",
        "collect_keys",
        ("Collect the keys and sign the handover protocol (Übergabeprotokoll)",),
    ),
    (
        "keys_registration",
        "check_grundbuch_entry",
        ("Check that the Grundbuch shows you as the owner",),
    ),
    (
        "keys_registration",
        "arrange_insurance_grundsteuer",
        ("Arrange insurance and set up Grundsteuer payments",),
    ),
]

_V3_TASKS = """
    FROM journey_step s, journey j
    WHERE journey_task.step_id = s.id
      AND s.journey_id = j.id
      AND j.journey_type = 'buying'
      AND j.journey_version >= 3
"""

_SET_KEY = sa.text(
    "UPDATE journey_task SET task_key = :key"
    + _V3_TASKS
    + " AND s.content_key = :content_key"
    " AND journey_task.task_key IS NULL"
    " AND journey_task.title IN :titles"
).bindparams(sa.bindparam("titles", expanding=True))

_CLEAR_KEY = sa.text(
    "UPDATE journey_task SET task_key = NULL"
    + _V3_TASKS
    + " AND s.content_key = :content_key"
    " AND journey_task.task_key = :key"
)


def upgrade() -> None:
    conn = op.get_bind()
    for content_key, key, titles in TASKS:
        conn.execute(
            _SET_KEY,
            {"key": key, "content_key": content_key, "titles": list(titles)},
        )


def downgrade() -> None:
    # "run_evaluation" was stored before this revision; keep it.
    conn = op.get_bind()
    for content_key, key, _ in TASKS:
        if key != "run_evaluation":
            conn.execute(_CLEAR_KEY, {"key": key, "content_key": content_key})
