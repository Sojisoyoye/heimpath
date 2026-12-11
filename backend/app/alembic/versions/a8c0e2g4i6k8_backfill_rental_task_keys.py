"""Give saved rental-plan tasks their task_key (#323)

Revision ID: a8c0e2g4i6k8
Revises: z6b8d0f2h4j6
Create Date: 2026-12-11

The API now shows rental plans in the reader's language too, looking the text
up by step content_key and task task_key like v3 buying plans. New rental plans
store a task_key on every task; this fills it in for saved rental tasks whose
title is still the exact template title, so anything else is left alone.
"""

import sqlalchemy as sa
from alembic import op

revision = "a8c0e2g4i6k8"
down_revision = "z6b8d0f2h4j6"
branch_labels = None
depends_on = None

# (step content_key, task_key, template title) as of this revision.
TASKS: list[tuple[str, str, str]] = [
    (
        "rental_search_requirements",
        "set_rent_budget",
        "Set your monthly rent budget (Kaltmiete + Nebenkosten)",
    ),
    (
        "rental_search_requirements",
        "list_neighbourhoods",
        "List preferred neighborhoods or city districts",
    ),
    (
        "rental_search_requirements",
        "decide_size_rooms",
        "Decide on minimum apartment size (sqm) and rooms",
    ),
    (
        "rental_search_requirements",
        "list_must_haves",
        "List must-have features (balcony, elevator, fitted kitchen)",
    ),
    (
        "rental_market_overview",
        "learn_kaltmiete_warmmiete",
        "Learn the difference between Kaltmiete (cold rent) and Warmmiete (warm rent)",
    ),
    (
        "rental_market_overview",
        "look_up_mietspiegel",
        "Look up the local Mietspiegel (rent index) for your target area",
    ),
    (
        "rental_market_overview",
        "learn_tenant_rights",
        "Understand basic tenant rights under BGB Mietrecht (§535-580a)",
    ),
    (
        "rental_market_overview",
        "research_nebenkosten",
        "Research typical Nebenkosten (utilities) costs in your area",
    ),
    (
        "rental_apartment_search",
        "set_portal_alerts",
        "Set up alerts on ImmoScout24 and Immowelt",
    ),
    (
        "rental_apartment_search",
        "check_wg_gesucht",
        "Check WG-Gesucht for shared apartments (if applicable)",
    ),
    (
        "rental_apartment_search",
        "contact_makler",
        "Contact local Makler (agents) in your target area",
    ),
    (
        "rental_apartment_search",
        "check_local_listings",
        "Check local newspapers and neighborhood bulletin boards",
    ),
    (
        "rental_application_documents",
        "request_schufa",
        "Request your SCHUFA Auskunft (credit report)",
    ),
    (
        "rental_application_documents",
        "get_mietschuldenfreiheit",
        "Get Mietschuldenfreiheitsbescheinigung from previous landlord",
    ),
    (
        "rental_application_documents",
        "prepare_selbstauskunft",
        "Prepare Selbstauskunft (tenant self-disclosure form)",
    ),
    (
        "rental_application_documents",
        "gather_income_proof",
        "Gather income proof (3 recent pay slips or employment contract)",
    ),
    ("rental_application_documents", "copy_id", "Prepare copy of ID/passport"),
    ("rental_viewings", "attend_viewings", "Schedule and attend apartment viewings"),
    (
        "rental_viewings",
        "check_condition",
        "Check water pressure, heating, windows, and electrical outlets",
    ),
    (
        "rental_viewings",
        "ask_nebenkosten",
        "Ask about Nebenkosten breakdown and last Betriebskostenabrechnung",
    ),
    (
        "rental_viewings",
        "note_defects",
        "Note any existing damage or defects for documentation",
    ),
    (
        "rental_submit_application",
        "write_cover_letter",
        "Write a brief, polite cover letter introducing yourself",
    ),
    (
        "rental_submit_application",
        "attach_documents",
        "Attach all required documents (SCHUFA, income, Selbstauskunft)",
    ),
    (
        "rental_submit_application",
        "follow_up",
        "Follow up with landlords within 2-3 days if no response",
    ),
    (
        "rental_contract_review",
        "review_rent_payment",
        "Review rent amount, payment due date, and bank details",
    ),
    (
        "rental_contract_review",
        "check_schoenheitsreparaturen",
        "Check Schonheitsreparaturen (cosmetic repair) clauses",
    ),
    (
        "rental_contract_review",
        "understand_notice_period",
        "Understand notice period (Kundigungsfrist) — typically 3 months",
    ),
    (
        "rental_contract_review",
        "check_rent_escalation",
        "Look for Staffelmiete or Indexmiete (rent escalation) clauses",
    ),
    (
        "rental_contract_review",
        "check_house_rules",
        "Verify pet, subletting, and modification rules",
    ),
    (
        "rental_kaution",
        "confirm_kaution_amount",
        "Confirm Kaution amount (max 3 months Kaltmiete by law)",
    ),
    (
        "rental_kaution",
        "choose_kaution_payment",
        "Choose payment method: lump sum, 3 installments, or Kautionskonto",
    ),
    (
        "rental_kaution",
        "check_separate_account",
        "Ensure landlord will hold deposit in a separate account",
    ),
    (
        "rental_nebenkosten",
        "review_nebenkosten_items",
        "Review the list of Nebenkosten items in your lease",
    ),
    (
        "rental_nebenkosten",
        "understand_warm_cold_rent",
        "Understand the difference between warm and cold rent",
    ),
    (
        "rental_nebenkosten",
        "learn_betriebskostenabrechnung",
        "Learn about the annual Betriebskostenabrechnung (utility bill settlement)",
    ),
    (
        "rental_nebenkosten",
        "check_chargeable_costs",
        "Check which costs are legally chargeable (BetrKV)",
    ),
    (
        "rental_negotiate",
        "identify_negotiable_clauses",
        "Identify clauses you want to negotiate (move-in date, Kaution installments)",
    ),
    (
        "rental_negotiate",
        "remove_unfair_clauses",
        "Request removal of unfair Schonheitsreparaturen clauses if present",
    ),
    (
        "rental_negotiate",
        "negotiate_repairs",
        "Negotiate any necessary apartment modifications or repairs before move-in",
    ),
    (
        "rental_sign_lease",
        "bring_id_income",
        "Bring valid ID and proof of income to signing",
    ),
    (
        "rental_sign_lease",
        "read_final_contract",
        "Read through the final version of the contract carefully",
    ),
    ("rental_sign_lease", "sign_all_copies", "Ensure both parties sign all copies"),
    (
        "rental_sign_lease",
        "keep_signed_copy",
        "Receive your signed copy and keep it safe",
    ),
    (
        "rental_initial_payment",
        "transfer_kaution",
        "Transfer Kaution (or first installment) to landlord's account",
    ),
    (
        "rental_initial_payment",
        "transfer_first_rent",
        "Transfer first month's rent before move-in date",
    ),
    (
        "rental_initial_payment",
        "keep_receipts",
        "Keep transfer receipts as proof of payment",
    ),
    (
        "rental_initial_payment",
        "set_up_dauerauftrag",
        "Set up Dauerauftrag (standing order) for monthly rent",
    ),
    (
        "rental_handover",
        "document_defects",
        "Walk through every room and document existing defects with photos",
    ),
    (
        "rental_handover",
        "record_meter_readings",
        "Record all meter readings (electricity, gas, water)",
    ),
    (
        "rental_handover",
        "sign_uebergabeprotokoll",
        "Complete and sign the Ubergabeprotokoll (handover protocol)",
    ),
    ("rental_handover", "collect_keys", "Collect all keys and test them"),
    (
        "rental_registration_utilities",
        "register_address",
        "Register at Burgeramt (Anmeldung) within 14 days of moving in",
    ),
    (
        "rental_registration_utilities",
        "get_wohnungsgeberbestaetigung",
        "Get Wohnungsgeberbestatigung (landlord confirmation) for registration",
    ),
    (
        "rental_registration_utilities",
        "set_up_energy",
        "Set up electricity and gas contracts",
    ),
    ("rental_registration_utilities", "set_up_internet", "Set up internet and phone"),
    (
        "rental_registration_utilities",
        "register_rundfunkbeitrag",
        "Register for GEZ (Rundfunkbeitrag) — €18.36 a month",
    ),
]

_RENTAL_TASKS = """
    FROM journey_step s, journey j
    WHERE journey_task.step_id = s.id
      AND s.journey_id = j.id
      AND j.journey_type = 'rental'
      AND s.content_key = :content_key
"""

_SET_KEY = sa.text(
    "UPDATE journey_task SET task_key = :key"
    + _RENTAL_TASKS
    + " AND journey_task.task_key IS NULL AND journey_task.title = :title"
)

_CLEAR_KEY = sa.text(
    "UPDATE journey_task SET task_key = NULL"
    + _RENTAL_TASKS
    + " AND journey_task.task_key = :key"
)


def upgrade() -> None:
    conn = op.get_bind()
    for content_key, key, title in TASKS:
        conn.execute(_SET_KEY, {"key": key, "content_key": content_key, "title": title})


def downgrade() -> None:
    conn = op.get_bind()
    for content_key, key, _ in TASKS:
        conn.execute(_CLEAR_KEY, {"key": key, "content_key": content_key})
