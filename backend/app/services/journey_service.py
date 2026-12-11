"""Journey Service.

Provides journey generation, progression, and management for the
guided property buying process.
"""

import logging
import uuid
from dataclasses import dataclass, replace
from datetime import datetime, timezone
from typing import Any

from sqlalchemy.orm import selectinload
from sqlmodel import Session, select

from app.email_i18n import DEFAULT_LANGUAGE, format_eur, resolve_language
from app.models.document import Document
from app.models.journey import (
    FinancingType,
    Journey,
    JourneyPhase,
    JourneyStep,
    JourneyTask,
    JourneyType,
    PropertyType,
    StepStatus,
    TaskCategory,
)
from app.models.property_evaluation import PropertyEvaluation
from app.schemas.journey import (
    GERMAN_STATE_CODES,
    MAX_BUDGET_EUROS,
    QuestionnaireAnswers,
)
from app.services import journey_i18n
from app.services.calculator_service import COST_DEFAULTS, STATE_RATES

logger = logging.getLogger(__name__)


class JourneyError(Exception):
    """Base exception for journey-related errors."""

    pass


class JourneyNotFoundError(JourneyError):
    """Raised when a journey is not found."""

    pass


class StepNotFoundError(JourneyError):
    """Raised when a journey step is not found."""

    pass


class InvalidStepTransitionError(JourneyError):
    """Raised when an invalid step transition is attempted."""

    pass


@dataclass
class StepTemplate:
    """Template for generating a journey step."""

    step_number: int
    phase: JourneyPhase
    title: str
    description: str
    estimated_duration_days: int
    content_key: str
    tasks: list[dict[str, Any]]
    conditions: dict[str, Any] | None = None  # Conditions for including this step
    prerequisites: list[int] | None = None
    related_laws: list[str] | None = None
    estimated_costs: dict[str, Any] | None = None


# Step templates for the German property buying journey.
# step_number is a stable template identifier, not a list position — gaps and
# non-sequential values are expected when conditional steps are inserted.
STEP_TEMPLATES: list[StepTemplate] = [
    # RESEARCH PHASE
    StepTemplate(
        step_number=1,
        phase=JourneyPhase.RESEARCH,
        title="Define Your Property Goals",
        description="Clarify what you're looking for in a property and set realistic expectations.",
        estimated_duration_days=7,
        content_key="research_goals",
        tasks=[
            {"title": "List your must-have features", "is_required": True},
            {"title": "Set your budget range", "is_required": True},
            {"title": "Choose preferred locations", "is_required": True},
            {"title": "Decide on property type", "is_required": False},
        ],
    ),
    StepTemplate(
        step_number=2,
        phase=JourneyPhase.RESEARCH,
        title="Understand the German Property Market",
        description="Learn about property prices, market trends, and regional differences.",
        estimated_duration_days=5,
        content_key="market_research",
        prerequisites=[1],
        tasks=[
            {
                "title": "Research average prices in your target area",
                "is_required": True,
            },
            {"title": "Understand price per sqm trends", "is_required": True},
            {
                "title": "Learn about Makler (agent) fees in your state",
                "is_required": True,
            },
            {
                "title": "Compare Grunderwerbsteuer (transfer tax) rates across states",
                "is_required": True,
            },
            {
                "title": "Research neighborhood amenities and infrastructure",
                "is_required": False,
            },
        ],
        related_laws=["BGB §433-453 (Kaufvertrag)"],
    ),
    StepTemplate(
        step_number=3,
        phase=JourneyPhase.RESEARCH,
        title="Find a Property",
        description="Search for properties matching your criteria and gather key information during viewings.",
        estimated_duration_days=30,
        content_key="property_search",
        prerequisites=[2],
        tasks=[
            {"title": "Set up alerts on ImmoScout24, Immowelt", "is_required": True},
            {"title": "Contact local Makler (agents)", "is_required": False},
            {"title": "Schedule and attend viewings", "is_required": True},
            {"title": "Take notes and photos at viewings", "is_required": True},
            {
                "title": "Request the property exposé from the agent",
                "is_required": True,
            },
            {
                "title": "Check the Grundbuchauszug (land registry extract)",
                "is_required": True,
            },
            {
                "title": "Review the Energieausweis (energy certificate)",
                "is_required": True,
            },
            {
                "title": "Verify building permits and planning permissions",
                "is_required": False,
            },
            {
                "title": "Check for encumbrances or easements on the property",
                "is_required": False,
            },
            {
                "title": "Consider commissioning a building survey",
                "is_required": False,
            },
        ],
        related_laws=["GBO (Grundbuchordnung)", "GModG (Gebäudemodernisierungsgesetz)"],
    ),
    StepTemplate(
        step_number=4,
        phase=JourneyPhase.RESEARCH,
        title="Evaluate Your Property",
        description="Assess the value and potential of properties you've found.",
        estimated_duration_days=7,
        content_key="property_evaluation",
        prerequisites=[3],
        tasks=[
            {"title": "Run evaluation calculator", "is_required": True},
            {"title": "Review cashflow analysis", "is_required": True},
            {"title": "Understand cost breakdown", "is_required": True},
            {"title": "Compare with market averages", "is_required": True},
        ],
    ),
    # Task order matters: _personalize_buying_costs() accesses tasks by index
    # (0=transfer tax, 1=notary, 2=land registry, 3=agent commission).
    StepTemplate(
        step_number=5,
        phase=JourneyPhase.RESEARCH,
        title="Learn About Buying Costs",
        description="Understand all the additional costs beyond the purchase price.",
        estimated_duration_days=3,
        content_key="buying_costs",
        prerequisites=[4],
        tasks=[
            {
                "title": "Calculate Grunderwerbsteuer (property transfer tax)",
                "is_required": True,
            },
            {"title": "Estimate notary fees (1.5-2%)", "is_required": True},
            {"title": "Factor in land registry fees (0.5%)", "is_required": True},
            {
                "title": "Budget for agent commission if applicable",
                "is_required": False,
            },
        ],
        estimated_costs={
            "grunderwerbsteuer": "3.5-6.5% (varies by state)",
            "notary_fees": "1.5-2%",
            "land_registry": "0.5%",
            "agent_commission": "3-7% (if applicable)",
        },
    ),
    # PREPARATION PHASE
    StepTemplate(
        step_number=6,
        phase=JourneyPhase.PREPARATION,
        title="Check Your Finances",
        description="Assess your financial situation and determine your borrowing capacity.",
        estimated_duration_days=7,
        content_key="finance_check",
        prerequisites=[5],
        tasks=[
            {"title": "Calculate your available savings", "is_required": True},
            {"title": "Review your monthly income and expenses", "is_required": True},
            {"title": "Check your SCHUFA credit score", "is_required": True},
            {"title": "Gather salary statements (last 3 months)", "is_required": True},
        ],
        conditions={"financing_type": ["mortgage", "mixed"]},
    ),
    StepTemplate(
        step_number=7,
        phase=JourneyPhase.PREPARATION,
        title="Get Mortgage Pre-Approval",
        description="Secure a financing commitment from a bank before property hunting.",
        estimated_duration_days=14,
        content_key="mortgage_preapproval",
        prerequisites=[6],
        tasks=[
            {
                "title": "Compare mortgage offers from multiple banks",
                "is_required": True,
            },
            {"title": "Submit mortgage application", "is_required": True},
            {
                "title": "Receive Finanzierungsbestätigung (financing confirmation)",
                "is_required": True,
            },
        ],
        conditions={"financing_type": ["mortgage", "mixed"]},
        related_laws=["BGB §488-505 (Darlehensvertrag)"],
    ),
    StepTemplate(
        step_number=8,
        phase=JourneyPhase.PREPARATION,
        title="Compare Mortgage Offers",
        description="Compare different mortgage offers to find the best terms for your situation.",
        estimated_duration_days=7,
        content_key="mortgage_comparison",
        prerequisites=[7],
        tasks=[
            {"title": "Compare interest rates", "is_required": True},
            {"title": "Review loan terms", "is_required": True},
            {"title": "Understand application requirements", "is_required": True},
            {"title": "Prepare application documents", "is_required": True},
        ],
        conditions={"financing_type": ["mortgage", "mixed"]},
    ),
    StepTemplate(
        step_number=18,
        phase=JourneyPhase.PREPARATION,
        title="Prepare Proof of Funds",
        description="As a cash buyer, you need to prove you have the funds available. Prepare bank documentation and plan your transfer.",
        estimated_duration_days=7,
        content_key="proof_of_funds",
        tasks=[
            {
                "title": "Gather recent bank statements (last 3-6 months)",
                "is_required": True,
            },
            {
                "title": "Request a proof of funds letter from your bank",
                "is_required": True,
            },
            {
                "title": "Open a German bank account if you don't have one",
                "is_required": True,
            },
            {
                "title": "Plan your funds transfer (exchange rates, fees, timing)",
                "is_required": True,
            },
        ],
        conditions={"financing_type": ["cash"]},
        prerequisites=[5],
        related_laws=[
            "GwG §10-11 (Sorgfaltspflichten — Anti-money laundering due diligence)"
        ],
    ),
    StepTemplate(
        step_number=9,
        phase=JourneyPhase.PREPARATION,
        title="Prepare Required Documents",
        description="Gather all documents needed for the property purchase, tailored to your situation.",
        estimated_duration_days=7,
        content_key="documents_prep",
        prerequisites=[5],
        tasks=[
            # Universal tasks — all buyers
            {"title": "Obtain proof of identity (passport/ID)", "is_required": True},
            {"title": "Get proof of address in Germany", "is_required": True},
            {"title": "Prepare recent bank statements", "is_required": True},
            # Non-resident tasks
            {
                "title": "Get apostilled or translated copies of personal documents",
                "is_required": True,
                "conditions": {"has_german_residency": False},
            },
            {
                "title": "Obtain proof of legal residency or visa documentation",
                "is_required": True,
                "conditions": {"has_german_residency": False},
            },
            # Mortgage/mixed tasks
            {
                "title": "Gather salary statements and employment contract",
                "is_required": True,
                "conditions": {"financing_type": ["mortgage", "mixed"]},
            },
            {
                "title": "Request your SCHUFA credit report",
                "is_required": True,
                "conditions": {"financing_type": ["mortgage", "mixed"]},
            },
        ],
    ),
    # BUYING PHASE
    StepTemplate(
        step_number=10,
        phase=JourneyPhase.BUYING,
        title="Property Due Diligence",
        description="Thoroughly investigate the property before making an offer.",
        estimated_duration_days=14,
        content_key="due_diligence",
        prerequisites=[3],
        tasks=[
            {
                "title": "Review the property exposé",
                "is_required": True,
            },
            {
                "title": "Request Grundbuchauszug (land registry extract)",
                "is_required": True,
            },
            {
                "title": "Review Energieausweis (energy certificate)",
                "is_required": True,
            },
            {"title": "Check for encumbrances or easements", "is_required": True},
            {"title": "Verify building permits and compliance", "is_required": True},
            {"title": "Consider hiring a property surveyor", "is_required": False},
            {
                "title": "Review HOA documents (Teilungserklärung)",
                "is_required": False,
            },
            {
                "title": "Consider hiring a real estate lawyer (Immobilienanwalt)",
                "is_required": False,
            },
        ],
        related_laws=["GBO (Grundbuchordnung)", "GModG (Gebäudemodernisierungsgesetz)"],
    ),
    StepTemplate(
        step_number=11,
        phase=JourneyPhase.BUYING,
        title="Make an Offer",
        description="Negotiate and submit your purchase offer.",
        estimated_duration_days=7,
        content_key="make_offer",
        prerequisites=[10],
        tasks=[
            {"title": "Determine your offer price", "is_required": True},
            {"title": "Submit written offer (Kaufangebot)", "is_required": True},
            {"title": "Negotiate terms if needed", "is_required": False},
            {"title": "Receive seller acceptance", "is_required": True},
        ],
    ),
    StepTemplate(
        step_number=12,
        phase=JourneyPhase.BUYING,
        title="Choose a Notar",
        description="Select a notary to handle the purchase contract.",
        estimated_duration_days=7,
        content_key="choose_notary",
        prerequisites=[11],
        tasks=[
            {"title": "Research local notaries", "is_required": True},
            {"title": "Schedule appointment", "is_required": True},
            {"title": "Provide required documents to notary", "is_required": True},
        ],
        related_laws=["BeurkG (Beurkundungsgesetz)", "BNotO (Bundesnotarordnung)"],
    ),
    StepTemplate(
        step_number=13,
        phase=JourneyPhase.BUYING,
        title="Review Purchase Contract",
        description="Carefully review the Kaufvertrag before signing.",
        estimated_duration_days=14,
        content_key="review_contract",
        prerequisites=[12],
        tasks=[
            {"title": "Receive draft Kaufvertrag from notary", "is_required": True},
            {"title": "Review all terms and conditions", "is_required": True},
            {"title": "Clarify any questions with notary", "is_required": True},
            {"title": "Consider professional contract review", "is_required": False},
        ],
        related_laws=["BGB §311b (Formvorschriften)"],
    ),
    StepTemplate(
        step_number=19,
        phase=JourneyPhase.BUYING,
        title="Secure Final Loan Commitment",
        description="After reviewing the purchase contract, submit it to your bank to receive the binding loan commitment (Darlehenszusage) before the notary appointment.",
        estimated_duration_days=14,
        content_key="loan_commitment",
        tasks=[
            {
                "title": "Submit the purchase contract draft to your bank",
                "is_required": True,
            },
            {
                "title": "Complete any remaining loan application documents",
                "is_required": True,
            },
            {
                "title": "Receive the formal loan commitment (Darlehenszusage)",
                "is_required": True,
            },
            {
                "title": "Review and sign the loan agreement (Darlehensvertrag)",
                "is_required": True,
            },
        ],
        conditions={"financing_type": ["mortgage", "mixed"]},
        prerequisites=[13],
        related_laws=[
            "BGB §488-505 (Darlehensvertrag)",
            "BGB §492 (Schriftform bei Verbraucherdarlehen)",
        ],
    ),
    StepTemplate(
        step_number=14,
        phase=JourneyPhase.BUYING,
        title="Sign at the Notary",
        description="Attend the notary appointment and sign the purchase contract.",
        estimated_duration_days=1,
        content_key="notary_signing",
        prerequisites=[13, 19],
        tasks=[
            {"title": "Bring valid ID to appointment", "is_required": True},
            {"title": "Listen to full contract reading", "is_required": True},
            {"title": "Sign the Kaufvertrag", "is_required": True},
            {"title": "Receive notarized copies", "is_required": True},
        ],
    ),
    # CLOSING PHASE
    StepTemplate(
        step_number=15,
        phase=JourneyPhase.CLOSING,
        title="Complete Payment",
        description="Transfer the purchase price to the seller.",
        estimated_duration_days=14,
        content_key="payment",
        prerequisites=[14],
        tasks=[
            {
                "title": "Wait for Auflassungsvormerkung (priority notice)",
                "is_required": True,
            },
            {"title": "Receive payment request from notary", "is_required": True},
            {"title": "Transfer purchase price", "is_required": True},
            {"title": "Confirm receipt with notary", "is_required": True},
        ],
        related_laws=["BGB §925 (Auflassung)"],
    ),
    StepTemplate(
        step_number=16,
        phase=JourneyPhase.CLOSING,
        title="Pay Transfer Tax",
        description="Pay the Grunderwerbsteuer to the tax office.",
        estimated_duration_days=30,
        content_key="transfer_tax",
        prerequisites=[14],
        tasks=[
            {"title": "Receive tax assessment from Finanzamt", "is_required": True},
            {"title": "Pay Grunderwerbsteuer", "is_required": True},
            {
                "title": "Receive Unbedenklichkeitsbescheinigung (tax clearance)",
                "is_required": True,
            },
        ],
        related_laws=["GrEStG (Grunderwerbsteuergesetz)"],
    ),
    StepTemplate(
        step_number=17,
        phase=JourneyPhase.CLOSING,
        title="Ownership Transfer",
        description="Complete the transfer and receive the keys.",
        estimated_duration_days=30,
        content_key="ownership_transfer",
        prerequisites=[15, 16],
        tasks=[
            {"title": "Notary submits for land registry update", "is_required": True},
            {"title": "Receive updated Grundbuchauszug", "is_required": True},
            {"title": "Collect keys from seller", "is_required": True},
            {
                "title": "Arrange utility transfer with seller (Übergabe)",
                "is_required": True,
            },
        ],
        related_laws=["GBO §13 (Eintragungsgrundsatz)"],
    ),
    # RENTAL INVESTOR STEPS (conditional on property_use = rent_out)
    # Step numbers 29-31 place these after the post-purchase ownership onboarding
    # (steps 25-28), ensuring they appear after the user takes possession and
    # completes registration — the correct logical point for an investor to
    # set up rental operations.
    StepTemplate(
        step_number=29,
        phase=JourneyPhase.RENTAL_SETUP,
        title="Understand Landlord Obligations",
        description="Learn about German landlord duties, tenant protections, and rental regulations before purchasing an investment property.",
        estimated_duration_days=5,
        content_key="rental_landlord_law",
        conditions={"property_use": ["rent_out"]},
        prerequisites=[2],
        tasks=[
            {
                "title": "Study BGB Mietrecht (§535-580a) tenant protection basics",
                "is_required": True,
            },
            {
                "title": "Understand Mietpreisbremse (rent control) rules in your target area",
                "is_required": True,
            },
            {
                "title": "Learn Kaution (deposit) regulations — max 3 months' cold rent",
                "is_required": True,
            },
            {
                "title": "Review Kündigungsschutz (eviction protection) requirements",
                "is_required": True,
            },
            {
                "title": "Check local Zweckentfremdungsverbot (prohibition of misuse) rules",
                "is_required": False,
            },
        ],
        related_laws=[
            "BGB §535-580a (Mietrecht)",
            "MietpreisbremseVO (Rent Control Ordinance)",
        ],
    ),
    StepTemplate(
        step_number=30,
        phase=JourneyPhase.RENTAL_SETUP,
        title="Analyze Rental Yield",
        description="Calculate expected rental returns, compare with local Mietspiegel, and assess the investment viability.",
        estimated_duration_days=5,
        content_key="rental_yield_analysis",
        conditions={"property_use": ["rent_out"]},
        prerequisites=[4],
        tasks=[
            {
                "title": "Look up local Mietspiegel (rent index) for your target area",
                "is_required": True,
            },
            {
                "title": "Calculate gross Mietrendite (rental yield) for the property",
                "is_required": True,
            },
            {
                "title": "Estimate net yield after costs (Hausgeld, maintenance, vacancy)",
                "is_required": True,
            },
            {
                "title": "Compare yields with market averages using the ROI calculator",
                "is_required": True,
            },
            {
                "title": "Research comparable rental listings in the neighborhood",
                "is_required": False,
            },
        ],
    ),
    StepTemplate(
        step_number=22,
        phase=JourneyPhase.OWNERSHIP,
        title="Plan Property Management",
        description="Decide between self-management and hiring a Hausverwaltung, and understand the associated costs.",
        estimated_duration_days=7,
        content_key="rental_property_management",
        conditions={"property_use": ["rent_out"]},
        prerequisites=[5],
        tasks=[
            {
                "title": "Compare self-management vs Hausverwaltung (property management agency)",
                "is_required": True,
            },
            {
                "title": "Get quotes from local Hausverwaltung companies (typically €20–30 per unit a month)",
                "is_required": True,
            },
            {
                "title": "Understand WEG-Verwaltung vs Mietverwaltung responsibilities",
                "is_required": True,
            },
            {
                "title": "Plan for maintenance reserve (Instandhaltungsrücklage)",
                "is_required": False,
            },
        ],
    ),
    StepTemplate(
        step_number=23,
        phase=JourneyPhase.BUYING,
        title="Prepare Rental Tax Strategy",
        description="Understand tax obligations for rental income in Germany, including deductions and depreciation.",
        estimated_duration_days=7,
        content_key="rental_tax_strategy",
        conditions={"property_use": ["rent_out"]},
        prerequisites=[10],
        tasks=[
            {
                "title": "Learn about Anlage V (income from renting) tax filing",
                "is_required": True,
            },
            {
                "title": "Identify deductible expenses (mortgage interest, repairs, Hausverwaltung fees)",
                "is_required": True,
            },
            {
                "title": "Understand AfA (Absetzung für Abnutzung) — 2% linear depreciation over 50 years",
                "is_required": True,
            },
            {
                "title": "Consider consulting a Steuerberater (tax advisor) for rental income",
                "is_required": False,
            },
        ],
        related_laws=[
            "EStG §21 (Einkünfte aus Vermietung und Verpachtung)",
            "EStG §7 (AfA — Absetzung für Abnutzung)",
        ],
    ),
    # OWNERSHIP PHASE (post-purchase onboarding — all buyers)
    StepTemplate(
        step_number=25,
        phase=JourneyPhase.OWNERSHIP,
        title="Complete Property Registration",
        description="Finalize ownership records, complete the handover, and transfer all utilities and registrations to your name.",
        estimated_duration_days=7,
        content_key="ownership_registration",
        prerequisites=[17],
        tasks=[
            {
                "title": "Confirm Grundbuch (land register) transfer is complete with notary",
                "is_required": True,
            },
            {
                "title": "Obtain all property keys and complete Übergabeprotokoll (handover protocol)",
                "is_required": True,
            },
            {
                "title": "Transfer utilities (electricity, gas, water, internet) to your name",
                "is_required": True,
            },
            {
                "title": "Register new address at Bürgeramt (Anmeldung)",
                "is_required": True,
                "conditions": {"property_use": ["live_in"]},
            },
            {
                "title": "Set up mail forwarding (Nachsendeauftrag) via Deutsche Post",
                "is_required": False,
            },
        ],
    ),
    StepTemplate(
        step_number=26,
        phase=JourneyPhase.OWNERSHIP,
        title="Arrange Property Insurance",
        description="Secure essential insurance coverage for your property, including building, liability, and contents insurance.",
        estimated_duration_days=5,
        content_key="ownership_insurance",
        prerequisites=[25],
        tasks=[
            {
                "title": "Arrange Wohngebäudeversicherung (building insurance)",
                "is_required": True,
            },
            {
                "title": "Consider Haus- und Grundbesitzerhaftpflicht (property liability insurance)",
                "is_required": True,
            },
            {
                "title": "Evaluate Elementarschadenversicherung (natural disaster) coverage for your region",
                "is_required": False,
            },
            {
                "title": "Set up Hausratversicherung (contents insurance)",
                "is_required": True,
                "conditions": {"property_use": ["live_in"]},
            },
            {
                "title": "Verify WEG building insurance policy covers your unit",
                "is_required": False,
                "conditions": {"property_type": ["apartment"]},
            },
        ],
    ),
    StepTemplate(
        step_number=27,
        phase=JourneyPhase.OWNERSHIP,
        title="Set Up Property Management",
        description="Establish ongoing management for your property — from condo administration to maintenance planning.",
        estimated_duration_days=7,
        content_key="ownership_management",
        prerequisites=[25],
        tasks=[
            {
                "title": "Contact WEG-Verwaltung and register as new owner",
                "is_required": True,
                "conditions": {"property_type": ["apartment"]},
            },
            {
                "title": "Set up Hausgeld (condo fees) payment via Dauerauftrag",
                "is_required": True,
                "conditions": {"property_type": ["apartment"]},
            },
            {
                "title": "Review Teilungserklärung and Hausordnung (house rules)",
                "is_required": False,
                "conditions": {"property_type": ["apartment"]},
            },
            {
                "title": "Plan annual maintenance budget (Instandhaltungsrücklage)",
                "is_required": True,
                "conditions": {"property_type": ["house"]},
            },
            {
                "title": "Identify local tradespeople for repairs (plumber, electrician, heating)",
                "is_required": False,
                "conditions": {"property_type": ["house"]},
            },
            {
                "title": "Register for waste collection (Müllabfuhr) service",
                "is_required": True,
            },
            {
                "title": "Schedule heating system inspection (Heizungswartung)",
                "is_required": False,
            },
        ],
    ),
    StepTemplate(
        step_number=28,
        phase=JourneyPhase.OWNERSHIP,
        title="Handle Property Tax & Finance",
        description="Set up property tax payments, track mortgage costs, and prepare for tax filing obligations.",
        estimated_duration_days=5,
        content_key="ownership_tax_finance",
        prerequisites=[25],
        tasks=[
            {
                "title": "Register for Grundsteuer (property tax) at local Finanzamt",
                "is_required": True,
            },
            {
                "title": "Set up Grundsteuer payment via Dauerauftrag (quarterly or annual)",
                "is_required": True,
            },
            {
                "title": "Track mortgage payments and request annual interest statement",
                "is_required": True,
                "conditions": {"financing_type": ["mortgage", "mixed"]},
            },
            {
                "title": "Prepare for Anlage V rental income tax filing",
                "is_required": True,
                "conditions": {"property_use": ["rent_out"]},
            },
            {
                "title": "Keep records of all property expenses for tax deduction",
                "is_required": True,
            },
        ],
    ),
    # RENTAL SETUP PHASE (rent-out investors only)
    StepTemplate(
        step_number=31,
        phase=JourneyPhase.RENTAL_SETUP,
        title="Set Up Rental Operations",
        description="Prepare everything needed to start renting out your property: lease template, tenant screening, and utility accounting.",
        estimated_duration_days=14,
        content_key="rental_operations_setup",
        conditions={"property_use": ["rent_out"]},
        prerequisites=[25],
        tasks=[
            {
                "title": "Prepare a Mietvertrag (lease agreement) using a standard template",
                "is_required": True,
            },
            {
                "title": "Set up tenant screening process (SCHUFA check, income verification)",
                "is_required": True,
            },
            {
                "title": "Plan Nebenkostenabrechnung (utility cost accounting) for tenants",
                "is_required": True,
            },
            {
                "title": "Arrange landlord insurance (Haus- und Grundbesitzerhaftpflicht)",
                "is_required": True,
            },
            {
                "title": "Create a Wohnungsübergabeprotokoll (handover protocol) template",
                "is_required": False,
            },
        ],
        related_laws=[
            "BGB §535 (Mietvertrag)",
            "BetrKV (Betriebskostenverordnung)",
            "HeizkostenV (Heizkostenverordnung)",
        ],
    ),
]

# ─────────────────────────────────────────────────────────────────────────────
# V2 buying journey — consolidated from ~28 templates down to ~18.
# step_number values are sequential (1-18) and serve as stable prerequisite
# references within this list.  Existing v1 journeys are not affected.
# ─────────────────────────────────────────────────────────────────────────────
# Task order in the "buying_costs" step MUST match _personalize_buying_costs():
# index 0 = transfer tax, 1 = notary, 2 = land registry, 3 = agent commission.
BUYING_STEP_TEMPLATES_V2: list[StepTemplate] = [
    # RESEARCH PHASE
    StepTemplate(
        step_number=1,
        phase=JourneyPhase.RESEARCH,
        title="Set Your Goals & Explore the Market",
        description="Define what you're looking for in a property and understand German market prices and trends.",
        estimated_duration_days=12,
        content_key="property_goals_and_market",
        tasks=[
            # Goals tasks (from old step 1)
            {"title": "List your must-have features", "is_required": True},
            {"title": "Set your budget range", "is_required": True},
            {"title": "Choose preferred locations", "is_required": True},
            {"title": "Decide on property type", "is_required": False},
            # Market tasks (from old step 2)
            {
                "title": "Research average prices in your target area",
                "is_required": True,
            },
            {"title": "Understand price per sqm trends", "is_required": True},
            {
                "title": "Learn about Makler (agent) fees in your state",
                "is_required": True,
            },
            {
                "title": "Compare Grunderwerbsteuer (transfer tax) rates across states",
                "is_required": True,
            },
            {
                "title": "Research neighborhood amenities and infrastructure",
                "is_required": False,
            },
        ],
        related_laws=["BGB §433-453 (Kaufvertrag)"],
    ),
    StepTemplate(
        step_number=2,
        phase=JourneyPhase.RESEARCH,
        title="Find & Evaluate Properties",
        description="Search for properties matching your criteria, attend viewings, and assess value.",
        estimated_duration_days=37,
        content_key="find_and_evaluate_property",
        prerequisites=[1],
        tasks=[
            # Search tasks (from old step 3)
            {"title": "Set up alerts on ImmoScout24, Immowelt", "is_required": True},
            {"title": "Contact local Makler (agents)", "is_required": False},
            {"title": "Schedule and attend viewings", "is_required": True},
            {"title": "Take notes and photos at viewings", "is_required": True},
            {
                "title": "Request the property exposé from the agent",
                "is_required": True,
            },
            {
                "title": "Check the Grundbuchauszug (land registry extract)",
                "is_required": True,
            },
            {
                "title": "Review the Energieausweis (energy certificate)",
                "is_required": True,
            },
            {
                "title": "Verify building permits and planning permissions",
                "is_required": False,
            },
            {
                "title": "Check for encumbrances or easements on the property",
                "is_required": False,
            },
            {
                "title": "Consider commissioning a building survey",
                "is_required": False,
            },
            # Evaluation tasks (from old step 4)
            {"title": "Run evaluation calculator", "is_required": True},
            {"title": "Review cashflow analysis", "is_required": True},
            {"title": "Understand cost breakdown", "is_required": True},
            {"title": "Compare with market averages", "is_required": True},
        ],
        related_laws=[
            "GBO (Grundbuchordnung)",
            "GModG (Gebäudemodernisierungsgesetz)",
        ],
    ),
    StepTemplate(
        step_number=3,
        phase=JourneyPhase.RESEARCH,
        title="Learn About Buying Costs",
        description="Understand all the additional costs beyond the purchase price.",
        estimated_duration_days=3,
        content_key="buying_costs",
        prerequisites=[2],
        tasks=[
            # Task order matters: _personalize_buying_costs() accesses by index
            # (0=transfer tax, 1=notary, 2=land registry, 3=agent commission).
            {
                "title": "Calculate Grunderwerbsteuer (property transfer tax)",
                "is_required": True,
            },
            {"title": "Estimate notary fees (1.5-2%)", "is_required": True},
            {"title": "Factor in land registry fees (0.5%)", "is_required": True},
            {
                "title": "Budget for agent commission if applicable",
                "is_required": False,
            },
        ],
        estimated_costs={
            "grunderwerbsteuer": "3.5-6.5% (varies by state)",
            # Notary and land registry together come to about 1.5-2%.
            "notary_fees": "1-1.5%",
            "land_registry": "0.5%",
            # §§ 656c/656d BGB: the buyer pays at most the seller's share; usually up to
            # 3.57% incl. VAT.
            "agent_commission": "up to 3.57% (if applicable)",
        },
    ),
    # PREPARATION PHASE
    StepTemplate(
        step_number=4,
        phase=JourneyPhase.PREPARATION,
        title="Secure Your Financing",
        description="Assess your finances, obtain pre-approval, and compare mortgage offers.",
        estimated_duration_days=28,
        content_key="secure_financing",
        prerequisites=[3],
        conditions={"financing_type": ["mortgage", "mixed"]},
        tasks=[
            # Finance check tasks (from old step 6)
            {"title": "Calculate your available savings", "is_required": True},
            {"title": "Review your monthly income and expenses", "is_required": True},
            {"title": "Check your SCHUFA credit score", "is_required": True},
            {
                "title": "Gather salary statements (last 3 months)",
                "is_required": True,
            },
            # Pre-approval tasks (from old step 7)
            {
                "title": "Compare mortgage offers from multiple banks",
                "is_required": True,
            },
            {"title": "Submit mortgage application", "is_required": True},
            {
                "title": "Receive Finanzierungsbestätigung (financing confirmation)",
                "is_required": True,
            },
            # Comparison tasks (from old step 8)
            {"title": "Compare interest rates", "is_required": True},
            {"title": "Review loan terms", "is_required": True},
            {"title": "Understand application requirements", "is_required": True},
            {"title": "Prepare application documents", "is_required": True},
        ],
        related_laws=["BGB §488-505 (Darlehensvertrag)"],
    ),
    # Mutually exclusive with "Secure Your Financing" above — only one step 4 is generated per journey.
    StepTemplate(
        step_number=4,
        phase=JourneyPhase.PREPARATION,
        title="Prepare Proof of Funds",
        description="As a cash buyer, prove you have the funds available and plan your transfer.",
        estimated_duration_days=7,
        content_key="proof_of_funds",
        prerequisites=[3],
        conditions={"financing_type": ["cash"]},
        tasks=[
            {
                "title": "Gather recent bank statements (last 3-6 months)",
                "is_required": True,
            },
            {
                "title": "Request a proof of funds letter from your bank",
                "is_required": True,
            },
            {
                "title": "Open a German bank account if you don't have one",
                "is_required": True,
            },
            {
                "title": "Plan your funds transfer (exchange rates, fees, timing)",
                "is_required": True,
            },
        ],
        related_laws=[
            "GwG §10-11 (Sorgfaltspflichten — Anti-money laundering due diligence)"
        ],
    ),
    StepTemplate(
        step_number=5,
        phase=JourneyPhase.PREPARATION,
        title="Prepare Required Documents",
        description="Gather all documents needed for the property purchase, tailored to your situation.",
        estimated_duration_days=7,
        content_key="documents_prep",
        prerequisites=[3],
        tasks=[
            {"title": "Obtain proof of identity (passport/ID)", "is_required": True},
            {"title": "Get proof of address in Germany", "is_required": True},
            {"title": "Prepare recent bank statements", "is_required": True},
            {
                "title": "Get apostilled or translated copies of personal documents",
                "is_required": True,
                "conditions": {"has_german_residency": False},
            },
            {
                "title": "Obtain proof of legal residency or visa documentation",
                "is_required": True,
                "conditions": {"has_german_residency": False},
            },
            {
                "title": "Gather salary statements and employment contract",
                "is_required": True,
                "conditions": {"financing_type": ["mortgage", "mixed"]},
            },
            {
                "title": "Request your SCHUFA credit report",
                "is_required": True,
                "conditions": {"financing_type": ["mortgage", "mixed"]},
            },
        ],
    ),
    # RENTAL INVESTOR RESEARCH STEPS (conditional on property_use = rent_out)
    StepTemplate(
        step_number=6,
        phase=JourneyPhase.RENTAL_SETUP,
        title="Understand Landlord Obligations",
        description="Learn about German landlord duties, tenant protections, and rental regulations.",
        estimated_duration_days=5,
        content_key="rental_landlord_law",
        prerequisites=[1],
        conditions={"property_use": ["rent_out"]},
        tasks=[
            {
                "title": "Study BGB Mietrecht (§535-580a) tenant protection basics",
                "is_required": True,
            },
            {
                "title": "Understand Mietpreisbremse (rent control) rules in your target area",
                "is_required": True,
            },
            {
                "title": "Learn Kaution (deposit) regulations — max 3 months' cold rent",
                "is_required": True,
            },
            {
                "title": "Review Kündigungsschutz (eviction protection) requirements",
                "is_required": True,
            },
            {
                "title": "Check local Zweckentfremdungsverbot (prohibition of misuse) rules",
                "is_required": False,
            },
        ],
        related_laws=[
            "BGB §535-580a (Mietrecht)",
            "MietpreisbremseVO (Rent Control Ordinance)",
        ],
    ),
    StepTemplate(
        step_number=7,
        phase=JourneyPhase.RENTAL_SETUP,
        title="Analyze Rental Yield",
        description="Calculate expected rental returns and assess the investment viability.",
        estimated_duration_days=5,
        content_key="rental_yield_analysis",
        prerequisites=[2],
        conditions={"property_use": ["rent_out"]},
        tasks=[
            {
                "title": "Look up local Mietspiegel (rent index) for your target area",
                "is_required": True,
            },
            {
                "title": "Calculate gross Mietrendite (rental yield) for the property",
                "is_required": True,
            },
            {
                "title": "Estimate net yield after costs (Hausgeld, maintenance, vacancy)",
                "is_required": True,
            },
            {
                "title": "Compare yields with market averages using the ROI calculator",
                "is_required": True,
            },
            {
                "title": "Research comparable rental listings in the neighborhood",
                "is_required": False,
            },
        ],
    ),
    StepTemplate(
        step_number=8,
        phase=JourneyPhase.OWNERSHIP,
        title="Plan Property Management",
        description="Decide between self-management and hiring a Hausverwaltung.",
        estimated_duration_days=7,
        content_key="rental_property_management",
        prerequisites=[3],
        conditions={"property_use": ["rent_out"]},
        tasks=[
            {
                "title": "Compare self-management vs Hausverwaltung (property management agency)",
                "is_required": True,
            },
            {
                "title": "Get quotes from local Hausverwaltung companies (typically €20–30 per unit a month)",
                "is_required": True,
            },
            {
                "title": "Understand WEG-Verwaltung vs Mietverwaltung responsibilities",
                "is_required": True,
            },
            {
                "title": "Plan for maintenance reserve (Instandhaltungsrücklage)",
                "is_required": False,
            },
        ],
    ),
    # BUYING PHASE
    StepTemplate(
        step_number=9,
        phase=JourneyPhase.BUYING,
        title="Inspect, Evaluate & Make an Offer",
        description="Complete due diligence on your chosen property and submit your purchase offer.",
        estimated_duration_days=21,
        content_key="due_diligence_and_offer",
        prerequisites=[2],
        tasks=[
            # Due diligence tasks (from old step 10)
            {
                "title": "Review the property exposé",
                "is_required": True,
            },
            {
                "title": "Request Grundbuchauszug (land registry extract)",
                "is_required": True,
            },
            {
                "title": "Review Energieausweis (energy certificate)",
                "is_required": True,
            },
            {"title": "Check for encumbrances or easements", "is_required": True},
            {"title": "Verify building permits and compliance", "is_required": True},
            {"title": "Consider hiring a property surveyor", "is_required": False},
            {
                "title": "Review HOA documents (Teilungserklärung)",
                "is_required": False,
            },
            {
                "title": "Consider hiring a real estate lawyer (Immobilienanwalt)",
                "is_required": False,
            },
            # Offer tasks (from old step 11)
            {"title": "Determine your offer price", "is_required": True},
            {"title": "Submit written offer (Kaufangebot)", "is_required": True},
            {"title": "Negotiate terms if needed", "is_required": False},
            {"title": "Receive seller acceptance", "is_required": True},
        ],
        related_laws=[
            "GBO (Grundbuchordnung)",
            "GModG (Gebäudemodernisierungsgesetz)",
        ],
    ),
    StepTemplate(
        step_number=10,
        phase=JourneyPhase.BUYING,
        title="Prepare Rental Tax Strategy",
        description="Understand tax obligations for rental income in Germany.",
        estimated_duration_days=7,
        content_key="rental_tax_strategy",
        prerequisites=[9],
        conditions={"property_use": ["rent_out"]},
        tasks=[
            {
                "title": "Learn about Anlage V (income from renting) tax filing",
                "is_required": True,
            },
            {
                "title": "Identify deductible expenses (mortgage interest, repairs, Hausverwaltung fees)",
                "is_required": True,
            },
            {
                "title": "Understand AfA (Absetzung für Abnutzung) — 2% linear depreciation over 50 years",
                "is_required": True,
            },
            {
                "title": "Consider consulting a Steuerberater (tax advisor) for rental income",
                "is_required": False,
            },
        ],
        related_laws=[
            "EStG §21 (Einkünfte aus Vermietung und Verpachtung)",
            "EStG §7 (AfA — Absetzung für Abnutzung)",
        ],
    ),
    StepTemplate(
        step_number=11,
        phase=JourneyPhase.BUYING,
        title="Notary Selection & Contract Review",
        description="Choose a notary and carefully review the Kaufvertrag before signing.",
        estimated_duration_days=21,
        content_key="notary_and_contract",
        prerequisites=[9],
        tasks=[
            # Notary selection tasks (from old step 12)
            {"title": "Research local notaries", "is_required": True},
            {"title": "Schedule appointment", "is_required": True},
            {"title": "Provide required documents to notary", "is_required": True},
            # Contract review tasks (from old step 13)
            {"title": "Receive draft Kaufvertrag from notary", "is_required": True},
            {"title": "Review all terms and conditions", "is_required": True},
            {"title": "Clarify any questions with notary", "is_required": True},
            {
                "title": "Consider professional contract review",
                "is_required": False,
            },
        ],
        related_laws=[
            "BeurkG (Beurkundungsgesetz)",
            "BNotO (Bundesnotarordnung)",
            "BGB §311b (Formvorschriften)",
        ],
    ),
    StepTemplate(
        step_number=12,
        phase=JourneyPhase.BUYING,
        title="Secure Final Loan Commitment",
        description="Submit the purchase contract to your bank and receive the binding Darlehenszusage.",
        estimated_duration_days=14,
        content_key="loan_commitment",
        prerequisites=[11],
        conditions={"financing_type": ["mortgage", "mixed"]},
        tasks=[
            {
                "title": "Submit the purchase contract draft to your bank",
                "is_required": True,
            },
            {
                "title": "Complete any remaining loan application documents",
                "is_required": True,
            },
            {
                "title": "Receive the formal loan commitment (Darlehenszusage)",
                "is_required": True,
            },
            {
                "title": "Review and sign the loan agreement (Darlehensvertrag)",
                "is_required": True,
            },
        ],
        related_laws=[
            "BGB §488-505 (Darlehensvertrag)",
            "BGB §492 (Schriftform bei Verbraucherdarlehen)",
        ],
    ),
    StepTemplate(
        step_number=13,
        phase=JourneyPhase.BUYING,
        title="Sign at the Notary",
        description="Attend the notary appointment and sign the purchase contract.",
        estimated_duration_days=1,
        content_key="notary_signing",
        # prerequisite 12 is conditional (mortgage/mixed) — resolved at generation time
        prerequisites=[11, 12],
        tasks=[
            {"title": "Bring valid ID to appointment", "is_required": True},
            {"title": "Listen to full contract reading", "is_required": True},
            {"title": "Sign the Kaufvertrag", "is_required": True},
            {"title": "Receive notarized copies", "is_required": True},
        ],
    ),
    # CLOSING PHASE
    StepTemplate(
        step_number=14,
        phase=JourneyPhase.CLOSING,
        title="Complete Payment & Transfer Tax",
        description="Transfer the purchase price and pay the Grunderwerbsteuer.",
        estimated_duration_days=44,
        content_key="payment_and_transfer_tax",
        prerequisites=[13],
        tasks=[
            # Payment tasks (from old step 15)
            {
                "title": "Wait for Auflassungsvormerkung (priority notice)",
                "is_required": True,
            },
            {"title": "Receive payment request from notary", "is_required": True},
            {"title": "Transfer purchase price", "is_required": True},
            {"title": "Confirm receipt with notary", "is_required": True},
            # Transfer tax tasks (from old step 16)
            {"title": "Receive tax assessment from Finanzamt", "is_required": True},
            {"title": "Pay Grunderwerbsteuer", "is_required": True},
            {
                "title": "Receive Unbedenklichkeitsbescheinigung (tax clearance)",
                "is_required": True,
            },
        ],
        related_laws=[
            "BGB §925 (Auflassung)",
            "GrEStG (Grunderwerbsteuergesetz)",
        ],
    ),
    StepTemplate(
        step_number=15,
        phase=JourneyPhase.CLOSING,
        title="Ownership Transfer",
        description="Complete the transfer and receive the keys.",
        estimated_duration_days=30,
        content_key="ownership_transfer",
        prerequisites=[14],
        tasks=[
            {"title": "Notary submits for land registry update", "is_required": True},
            {"title": "Receive updated Grundbuchauszug", "is_required": True},
            {"title": "Collect keys from seller", "is_required": True},
            {
                "title": "Arrange utility transfer with seller (Übergabe)",
                "is_required": True,
            },
        ],
        related_laws=["GBO §13 (Eintragungsgrundsatz)"],
    ),
    # OWNERSHIP PHASE
    StepTemplate(
        step_number=16,
        phase=JourneyPhase.OWNERSHIP,
        title="Register Property & Arrange Insurance",
        description="Finalize ownership records and secure essential insurance coverage.",
        estimated_duration_days=12,
        content_key="registration_and_insurance",
        prerequisites=[15],
        tasks=[
            # Registration tasks (from old step 25)
            {
                "title": "Confirm Grundbuch (land register) transfer is complete with notary",
                "is_required": True,
            },
            {
                "title": "Obtain all property keys and complete Übergabeprotokoll (handover protocol)",
                "is_required": True,
            },
            {
                "title": "Transfer utilities (electricity, gas, water, internet) to your name",
                "is_required": True,
            },
            {
                "title": "Register new address at Bürgeramt (Anmeldung)",
                "is_required": True,
                "conditions": {"property_use": ["live_in"]},
            },
            {
                "title": "Set up mail forwarding (Nachsendeauftrag) via Deutsche Post",
                "is_required": False,
            },
            # Insurance tasks (from old step 26)
            {
                "title": "Arrange Wohngebäudeversicherung (building insurance)",
                "is_required": True,
            },
            {
                "title": "Consider Haus- und Grundbesitzerhaftpflicht (property liability insurance)",
                "is_required": True,
            },
            {
                "title": "Evaluate Elementarschadenversicherung (natural disaster) coverage for your region",
                "is_required": False,
            },
            {
                "title": "Set up Hausratversicherung (contents insurance)",
                "is_required": True,
                "conditions": {"property_use": ["live_in"]},
            },
            {
                "title": "Verify WEG building insurance policy covers your unit",
                "is_required": False,
                "conditions": {"property_type": ["apartment"]},
            },
        ],
    ),
    StepTemplate(
        step_number=17,
        phase=JourneyPhase.OWNERSHIP,
        title="Set Up Property Management & Finance",
        description="Establish ongoing management and set up property tax payments.",
        estimated_duration_days=12,
        content_key="management_and_finance_setup",
        prerequisites=[16],
        tasks=[
            # Management tasks (from old step 27)
            {
                "title": "Contact WEG-Verwaltung and register as new owner",
                "is_required": True,
                "conditions": {"property_type": ["apartment"]},
            },
            {
                "title": "Set up Hausgeld (condo fees) payment via Dauerauftrag",
                "is_required": True,
                "conditions": {"property_type": ["apartment"]},
            },
            {
                "title": "Review Teilungserklärung and Hausordnung (house rules)",
                "is_required": False,
                "conditions": {"property_type": ["apartment"]},
            },
            {
                "title": "Plan annual maintenance budget (Instandhaltungsrücklage)",
                "is_required": True,
                "conditions": {"property_type": ["house"]},
            },
            {
                "title": "Identify local tradespeople for repairs (plumber, electrician, heating)",
                "is_required": False,
                "conditions": {"property_type": ["house"]},
            },
            {
                "title": "Register for waste collection (Müllabfuhr) service",
                "is_required": True,
            },
            {
                "title": "Schedule heating system inspection (Heizungswartung)",
                "is_required": False,
            },
            # Finance tasks (from old step 28)
            {
                "title": "Register for Grundsteuer (property tax) at local Finanzamt",
                "is_required": True,
            },
            {
                "title": "Set up Grundsteuer payment via Dauerauftrag (quarterly or annual)",
                "is_required": True,
            },
            {
                "title": "Track mortgage payments and request annual interest statement",
                "is_required": True,
                "conditions": {"financing_type": ["mortgage", "mixed"]},
            },
            {
                "title": "Prepare for Anlage V rental income tax filing",
                "is_required": True,
                "conditions": {"property_use": ["rent_out"]},
            },
            {
                "title": "Keep records of all property expenses for tax deduction",
                "is_required": True,
            },
        ],
    ),
    # RENTAL SETUP (rental investors only)
    StepTemplate(
        step_number=18,
        phase=JourneyPhase.RENTAL_SETUP,
        title="Set Up Rental Operations",
        description="Prepare everything needed to start renting: lease template, tenant screening, and utility accounting.",
        estimated_duration_days=14,
        content_key="rental_operations_setup",
        prerequisites=[15],
        conditions={"property_use": ["rent_out"]},
        tasks=[
            {
                "title": "Prepare a Mietvertrag (lease agreement) using a standard template",
                "is_required": True,
            },
            {
                "title": "Set up tenant screening process (SCHUFA check, income verification)",
                "is_required": True,
            },
            {
                "title": "Plan Nebenkostenabrechnung (utility cost accounting) for tenants",
                "is_required": True,
            },
            {
                "title": "Arrange landlord insurance (Haus- und Grundbesitzerhaftpflicht)",
                "is_required": True,
            },
            {
                "title": "Create a Wohnungsübergabeprotokoll (handover protocol) template",
                "is_required": False,
            },
        ],
        related_laws=[
            "BGB §535 (Mietvertrag)",
            "BetrKV (Betriebskostenverordnung)",
            "HeizkostenV (Heizkostenverordnung)",
        ],
    ),
]

# v3 "journey lite": seven steps that follow the real purchase, at most three
# tasks each. Only tasks that block the next step are required; a step counts
# as done once its required tasks are checked. Guide content lives in the
# frontend ("Learn more"), keyed by content_key.
#
# Every v3 task has a task_key. The step and task text comes from the English
# catalogue (journey-i18n/en.json, keyed by content_key and task_key); the API
# shows it in the reader's language (see localize_step / localize_task).
CURRENT_BUYING_JOURNEY_VERSION = 3
V3_MAX_TASKS_PER_STEP = 3
# task_key of the task completed automatically when an evaluation is saved.
EVALUATION_TASK_KEY = "run_evaluation"
# task_key of the v3 task whose description carries the cost estimate.
TOTAL_COST_TASK_KEY = "calculate_total_cost"


def _v3_step(
    content_key: str,
    *,
    step_number: int,
    phase: JourneyPhase,
    estimated_duration_days: int,
    tasks: list[dict[str, Any]],
    conditions: dict[str, Any] | None = None,
    related_laws: list[str] | None = None,
    estimated_costs: dict[str, Any] | None = None,
) -> StepTemplate:
    """A v3 step template with its English text from the catalogue."""
    copy = journey_i18n.english_step(content_key)
    return StepTemplate(
        step_number=step_number,
        phase=phase,
        title=copy["title"],
        description=copy["description"],
        estimated_duration_days=estimated_duration_days,
        content_key=content_key,
        tasks=[{**task, "title": copy["tasks"][task["task_key"]]} for task in tasks],
        conditions=conditions,
        related_laws=related_laws,
        estimated_costs=estimated_costs,
    )


_MORTGAGE_OR_MIXED = {"financing_type": ["mortgage", "mixed"]}

BUYING_STEP_TEMPLATES_V3: list[StepTemplate] = [
    _v3_step(
        "total_cost",
        step_number=1,
        phase=JourneyPhase.RESEARCH,
        estimated_duration_days=1,
        tasks=[
            {"task_key": TOTAL_COST_TASK_KEY, "is_required": True},
            {"task_key": "set_aside_savings", "is_required": False},
        ],
        related_laws=["GrEStG (Grunderwerbsteuergesetz)", "GNotKG"],
        estimated_costs={
            "grunderwerbsteuer": "3.5-6.5% (varies by state)",
            "notary_fees": "1-1.5%",
            "land_registry": "0.5%",
            "agent_commission": "up to 3.57% (if applicable)",
        },
    ),
    _v3_step(
        "financing_ready",
        step_number=2,
        phase=JourneyPhase.PREPARATION,
        estimated_duration_days=21,
        conditions=_MORTGAGE_OR_MIXED,
        tasks=[
            {"task_key": "check_borrowing", "is_required": False},
            {"task_key": "gather_documents", "is_required": False},
            {"task_key": "get_financing_confirmation", "is_required": True},
        ],
        related_laws=["BGB §488-505 (Darlehensvertrag)"],
    ),
    # Mutually exclusive with "Get your financing ready" — cash buyers only.
    _v3_step(
        "funds_ready",
        step_number=2,
        phase=JourneyPhase.PREPARATION,
        estimated_duration_days=7,
        conditions={"financing_type": ["cash"]},
        tasks=[
            {"task_key": "get_proof_of_funds", "is_required": True},
            {"task_key": "plan_funds_transfer", "is_required": False},
        ],
        related_laws=["GwG §10-11 (Sorgfaltspflichten)"],
    ),
    _v3_step(
        "find_and_evaluate",
        step_number=3,
        phase=JourneyPhase.BUYING,
        estimated_duration_days=30,
        tasks=[
            {"task_key": "shortlist_listings", "is_required": False},
            {"task_key": EVALUATION_TASK_KEY, "is_required": True},
            {
                "task_key": "check_mietspiegel",
                "is_required": False,
                "conditions": {"property_use": ["rent_out"]},
            },
        ],
    ),
    _v3_step(
        "paperwork_and_offer",
        step_number=4,
        phase=JourneyPhase.BUYING,
        estimated_duration_days=14,
        tasks=[
            {"task_key": "read_grundbuch_energieausweis", "is_required": True},
            {
                "task_key": "read_teilungserklaerung",
                "is_required": False,
                "conditions": {"property_type": ["apartment"]},
            },
            {"task_key": "send_offer", "is_required": True},
        ],
        related_laws=["GBO (Grundbuchordnung)", "GModG (Gebäudemodernisierungsgesetz)"],
    ),
    _v3_step(
        "notary_contract",
        step_number=5,
        phase=JourneyPhase.BUYING,
        estimated_duration_days=21,
        tasks=[
            {"task_key": "read_draft_contract", "is_required": False},
            {
                "task_key": "get_binding_loan_offer",
                "is_required": True,
                "conditions": _MORTGAGE_OR_MIXED,
            },
            {"task_key": "sign_contract", "is_required": True},
        ],
        related_laws=[
            "BeurkG §17 (Beurkundungsgesetz)",
            "BGB §311b (Formvorschriften)",
        ],
    ),
    _v3_step(
        "payment_transfer",
        step_number=6,
        phase=JourneyPhase.CLOSING,
        estimated_duration_days=30,
        tasks=[
            {"task_key": "pay_transfer_tax", "is_required": True},
            {"task_key": "pay_purchase_price", "is_required": True},
        ],
        related_laws=["BGB §925 (Auflassung)", "GrEStG (Grunderwerbsteuergesetz)"],
    ),
    _v3_step(
        "keys_registration",
        step_number=7,
        phase=JourneyPhase.OWNERSHIP,
        estimated_duration_days=30,
        tasks=[
            {"task_key": "collect_keys", "is_required": True},
            {"task_key": "check_grundbuch_entry", "is_required": True},
            {"task_key": "arrange_insurance_grundsteuer", "is_required": False},
        ],
        related_laws=["GBO §13 (Eintragungsgrundsatz)", "GrStG (Grundsteuergesetz)"],
    ),
]

# Defaults for questions the v3 quick start no longer asks.
V3_DEFAULT_PROPERTY_TYPE = PropertyType.APARTMENT
V3_DEFAULT_FINANCING_TYPE = FinancingType.MORTGAGE


# Step templates for the tenant rental journey (apartment search → move-in).
RENTAL_STEP_TEMPLATES: list[StepTemplate] = [
    # RENTAL_SEARCH phase
    StepTemplate(
        step_number=1,
        phase=JourneyPhase.RENTAL_SEARCH,
        title="Define Your Rental Requirements",
        description="Clarify your budget, preferred location, apartment size, and must-have features before starting your search.",
        estimated_duration_days=3,
        content_key="rental_search_requirements",
        tasks=[
            {
                "title": "Set your monthly rent budget (Kaltmiete + Nebenkosten)",
                "is_required": True,
            },
            {
                "title": "List preferred neighborhoods or city districts",
                "is_required": True,
            },
            {
                "title": "Decide on minimum apartment size (sqm) and rooms",
                "is_required": True,
            },
            {
                "title": "List must-have features (balcony, elevator, fitted kitchen)",
                "is_required": False,
            },
        ],
    ),
    StepTemplate(
        step_number=2,
        phase=JourneyPhase.RENTAL_SEARCH,
        title="Understand the German Rental Market",
        description="Learn key concepts: Kaltmiete vs Warmmiete, Mietspiegel, tenant rights, and how the German rental system works.",
        estimated_duration_days=3,
        content_key="rental_market_overview",
        prerequisites=[1],
        tasks=[
            {
                "title": "Learn the difference between Kaltmiete (cold rent) and Warmmiete (warm rent)",
                "is_required": True,
            },
            {
                "title": "Look up the local Mietspiegel (rent index) for your target area",
                "is_required": True,
            },
            {
                "title": "Understand basic tenant rights under BGB Mietrecht (§535-580a)",
                "is_required": True,
            },
            {
                "title": "Research typical Nebenkosten (utilities) costs in your area",
                "is_required": False,
            },
        ],
        related_laws=["BGB §535-580a (Mietrecht)"],
    ),
    StepTemplate(
        step_number=3,
        phase=JourneyPhase.RENTAL_SEARCH,
        title="Search for Apartments",
        description="Use online portals, local networks, and agents to find available apartments matching your criteria.",
        estimated_duration_days=14,
        content_key="rental_apartment_search",
        prerequisites=[2],
        tasks=[
            {"title": "Set up alerts on ImmoScout24 and Immowelt", "is_required": True},
            {
                "title": "Check WG-Gesucht for shared apartments (if applicable)",
                "is_required": False,
            },
            {
                "title": "Contact local Makler (agents) in your target area",
                "is_required": False,
            },
            {
                "title": "Check local newspapers and neighborhood bulletin boards",
                "is_required": False,
            },
        ],
    ),
    # RENTAL_APPLICATION phase
    StepTemplate(
        step_number=4,
        phase=JourneyPhase.RENTAL_APPLICATION,
        title="Prepare Application Documents",
        description="Gather all documents landlords typically require: SCHUFA, income proof, Mietschuldenfreiheitsbescheinigung, and Selbstauskunft.",
        estimated_duration_days=7,
        content_key="rental_application_documents",
        prerequisites=[3],
        tasks=[
            {
                "title": "Request your SCHUFA Auskunft (credit report)",
                "is_required": True,
            },
            {
                "title": "Get Mietschuldenfreiheitsbescheinigung from previous landlord",
                "is_required": True,
            },
            {
                "title": "Prepare Selbstauskunft (tenant self-disclosure form)",
                "is_required": True,
            },
            {
                "title": "Gather income proof (3 recent pay slips or employment contract)",
                "is_required": True,
            },
            {"title": "Prepare copy of ID/passport", "is_required": True},
        ],
    ),
    StepTemplate(
        step_number=5,
        phase=JourneyPhase.RENTAL_APPLICATION,
        title="Attend Viewings (Besichtigung)",
        description="Visit apartments, evaluate condition, ask the right questions, and watch for red flags.",
        estimated_duration_days=14,
        content_key="rental_viewings",
        prerequisites=[4],
        tasks=[
            {"title": "Schedule and attend apartment viewings", "is_required": True},
            {
                "title": "Check water pressure, heating, windows, and electrical outlets",
                "is_required": True,
            },
            {
                "title": "Ask about Nebenkosten breakdown and last Betriebskostenabrechnung",
                "is_required": True,
            },
            {
                "title": "Note any existing damage or defects for documentation",
                "is_required": False,
            },
        ],
    ),
    StepTemplate(
        step_number=6,
        phase=JourneyPhase.RENTAL_APPLICATION,
        title="Submit Applications",
        description="Send your application package to landlords. Tips for standing out in a competitive market.",
        estimated_duration_days=7,
        content_key="rental_submit_application",
        prerequisites=[5],
        tasks=[
            {
                "title": "Write a brief, polite cover letter introducing yourself",
                "is_required": True,
            },
            {
                "title": "Attach all required documents (SCHUFA, income, Selbstauskunft)",
                "is_required": True,
            },
            {
                "title": "Follow up with landlords within 2-3 days if no response",
                "is_required": False,
            },
        ],
    ),
    # RENTAL_CONTRACT phase
    StepTemplate(
        step_number=7,
        phase=JourneyPhase.RENTAL_CONTRACT,
        title="Review the Mietvertrag",
        description="Carefully review the lease agreement. Understand key clauses, identify red flags, and know your rights.",
        estimated_duration_days=5,
        content_key="rental_contract_review",
        prerequisites=[6],
        tasks=[
            {
                "title": "Review rent amount, payment due date, and bank details",
                "is_required": True,
            },
            {
                "title": "Check Schonheitsreparaturen (cosmetic repair) clauses",
                "is_required": True,
            },
            {
                "title": "Understand notice period (Kundigungsfrist) — typically 3 months",
                "is_required": True,
            },
            {
                "title": "Look for Staffelmiete or Indexmiete (rent escalation) clauses",
                "is_required": True,
            },
            {
                "title": "Verify pet, subletting, and modification rules",
                "is_required": False,
            },
        ],
        related_laws=["BGB §535-548 (Mietvertrag)", "BGB §573-574c (Kundigung)"],
    ),
    StepTemplate(
        step_number=8,
        phase=JourneyPhase.RENTAL_CONTRACT,
        title="Understand Kaution Requirements",
        description="Learn about security deposit rules: maximum amount, payment options, and your rights regarding the deposit.",
        estimated_duration_days=3,
        content_key="rental_kaution",
        prerequisites=[7],
        tasks=[
            {
                "title": "Confirm Kaution amount (max 3 months Kaltmiete by law)",
                "is_required": True,
            },
            {
                "title": "Choose payment method: lump sum, 3 installments, or Kautionskonto",
                "is_required": True,
            },
            {
                "title": "Ensure landlord will hold deposit in a separate account",
                "is_required": True,
            },
        ],
        related_laws=["BGB §551 (Begrenzung und Anlage von Mietsicherheiten)"],
    ),
    StepTemplate(
        step_number=9,
        phase=JourneyPhase.RENTAL_CONTRACT,
        title="Understand Nebenkosten",
        description="Learn what's included in Nebenkosten (utility costs), how the annual Betriebskostenabrechnung works, and what landlords can charge.",
        estimated_duration_days=3,
        content_key="rental_nebenkosten",
        prerequisites=[7],
        tasks=[
            {
                "title": "Review the list of Nebenkosten items in your lease",
                "is_required": True,
            },
            {
                "title": "Understand the difference between warm and cold rent",
                "is_required": True,
            },
            {
                "title": "Learn about the annual Betriebskostenabrechnung (utility bill settlement)",
                "is_required": True,
            },
            {
                "title": "Check which costs are legally chargeable (BetrKV)",
                "is_required": False,
            },
        ],
        related_laws=[
            "BetrKV (Betriebskostenverordnung)",
            "HeizkostenV (Heizkostenverordnung)",
        ],
    ),
    StepTemplate(
        step_number=10,
        phase=JourneyPhase.RENTAL_CONTRACT,
        title="Negotiate Terms",
        description="Know what's negotiable in a German lease and when to push back on unfavorable terms.",
        estimated_duration_days=3,
        content_key="rental_negotiate",
        prerequisites=[7],
        tasks=[
            {
                "title": "Identify clauses you want to negotiate (move-in date, Kaution installments)",
                "is_required": False,
            },
            {
                "title": "Request removal of unfair Schonheitsreparaturen clauses if present",
                "is_required": False,
            },
            {
                "title": "Negotiate any necessary apartment modifications or repairs before move-in",
                "is_required": False,
            },
        ],
    ),
    # RENTAL_MOVE_IN phase
    StepTemplate(
        step_number=11,
        phase=JourneyPhase.RENTAL_MOVE_IN,
        title="Sign the Mietvertrag",
        description="Finalize and sign the lease agreement. Know what to bring and what to verify before signing.",
        estimated_duration_days=1,
        content_key="rental_sign_lease",
        prerequisites=[7, 8],
        tasks=[
            {
                "title": "Bring valid ID and proof of income to signing",
                "is_required": True,
            },
            {
                "title": "Read through the final version of the contract carefully",
                "is_required": True,
            },
            {"title": "Ensure both parties sign all copies", "is_required": True},
            {"title": "Receive your signed copy and keep it safe", "is_required": True},
        ],
    ),
    StepTemplate(
        step_number=12,
        phase=JourneyPhase.RENTAL_MOVE_IN,
        title="Pay Kaution & First Rent",
        description="Transfer the security deposit and first month's rent according to the lease terms.",
        estimated_duration_days=3,
        content_key="rental_initial_payment",
        prerequisites=[11],
        tasks=[
            {
                "title": "Transfer Kaution (or first installment) to landlord's account",
                "is_required": True,
            },
            {
                "title": "Transfer first month's rent before move-in date",
                "is_required": True,
            },
            {
                "title": "Keep transfer receipts as proof of payment",
                "is_required": True,
            },
            {
                "title": "Set up Dauerauftrag (standing order) for monthly rent",
                "is_required": False,
            },
        ],
    ),
    StepTemplate(
        step_number=13,
        phase=JourneyPhase.RENTAL_MOVE_IN,
        title="Complete Wohnungsubergabe",
        description="Conduct the apartment handover with the landlord. Document everything in the Ubergabeprotokoll.",
        estimated_duration_days=1,
        content_key="rental_handover",
        prerequisites=[12],
        tasks=[
            {
                "title": "Walk through every room and document existing defects with photos",
                "is_required": True,
            },
            {
                "title": "Record all meter readings (electricity, gas, water)",
                "is_required": True,
            },
            {
                "title": "Complete and sign the Ubergabeprotokoll (handover protocol)",
                "is_required": True,
            },
            {"title": "Collect all keys and test them", "is_required": True},
        ],
    ),
    StepTemplate(
        step_number=14,
        phase=JourneyPhase.RENTAL_MOVE_IN,
        title="Complete Anmeldung & Utilities",
        description="Register your new address at the Burgeramt and set up utilities, internet, and GEZ.",
        estimated_duration_days=7,
        content_key="rental_registration_utilities",
        prerequisites=[13],
        tasks=[
            {
                "title": "Register at Burgeramt (Anmeldung) within 14 days of moving in",
                "is_required": True,
            },
            {
                "title": "Get Wohnungsgeberbestatigung (landlord confirmation) for registration",
                "is_required": True,
            },
            {"title": "Set up electricity and gas contracts", "is_required": True},
            {"title": "Set up internet and phone", "is_required": False},
            {
                "title": "Register for GEZ (Rundfunkbeitrag) — €18.36 a month",
                "is_required": True,
            },
        ],
        related_laws=["BMG §17 (Anmeldung bei der Meldebehorde)"],
    ),
]


def _format_eur(amount: float) -> str:
    """Format a float as a rounded euro amount (e.g. '€18,000'), as in the app."""
    return f"€{amount:,.0f}"


def _personalize_cost_task(
    original: dict[str, Any],
    title: str,
    pct: float,
    budget: int,
    cost_suffix: str = "",
) -> tuple[dict[str, Any], str]:
    """Build a personalized cost task and its estimated_costs string.

    Args:
        original: Original task dict to spread into the result.
        title: Personalized task title.
        pct: Cost percentage rate.
        budget: User's budget in euros.
        cost_suffix: Optional suffix inside the parentheses (e.g. ", if applicable").

    Returns:
        (task_dict, cost_label) tuple.
    """
    amount = budget * (pct / 100)
    desc = f"Estimated: {_format_eur(amount)} ({pct}% of {_format_eur(budget)})"
    cost_label = f"{_format_eur(amount)} ({pct}%{cost_suffix})"
    return {**original, "title": title, "description": desc}, cost_label


def _personalize_buying_costs(
    template: StepTemplate, answers: QuestionnaireAnswers
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """Personalize Step 5 buying-cost tasks using the user's budget and state.

    Returns a (tasks, estimated_costs) tuple ready to be stored on the step.
    """
    budget = answers.budget_euros
    state_entry = STATE_RATES.get(answers.property_location or "")
    fallback_costs = template.estimated_costs or {}

    notary_pct = COST_DEFAULTS.notary_fee_percent
    registry_pct = COST_DEFAULTS.land_registry_fee_percent
    agent_pct = COST_DEFAULTS.agent_commission_percent

    tasks: list[dict[str, Any]] = []
    estimated_costs: dict[str, Any] = {}

    # --- Transfer tax task (state-dependent) ---
    original_tax_task = template.tasks[0]
    if state_entry:
        state_name, tax_rate = state_entry
        title = f"Calculate Grunderwerbsteuer ({tax_rate}% in {state_name})"
        if budget is not None:
            task, cost_label = _personalize_cost_task(
                original_tax_task, title, tax_rate, budget
            )
            tasks.append(task)
        else:
            tasks.append({**original_tax_task, "title": title, "description": None})
            cost_label = f"{tax_rate}% in {state_name}"
        estimated_costs["grunderwerbsteuer"] = cost_label
    else:
        tasks.append(original_tax_task)
        estimated_costs["grunderwerbsteuer"] = fallback_costs.get(
            "grunderwerbsteuer", "3.5-6.5% (varies by state)"
        )

    # --- Notary, land registry, agent tasks (budget-dependent only) ---
    cost_specs: list[tuple[int, str, float, str, str]] = [
        (1, f"Estimate notary fees ({notary_pct}%)", notary_pct, "notary_fees", ""),
        (
            2,
            f"Factor in land registry fees ({registry_pct}%)",
            registry_pct,
            "land_registry",
            "",
        ),
        (
            3,
            f"Budget for agent commission ({agent_pct}%)",
            agent_pct,
            "agent_commission",
            ", if applicable",
        ),
    ]
    for idx, title, pct, cost_key, suffix in cost_specs:
        original = template.tasks[idx]
        if budget is not None:
            task, cost_label = _personalize_cost_task(
                original, title, pct, budget, cost_suffix=suffix
            )
            tasks.append(task)
            estimated_costs[cost_key] = cost_label
        else:
            tasks.append(original)
            estimated_costs[cost_key] = fallback_costs.get(cost_key, f"{pct}%")

    # --- Total estimated ---
    if budget is not None:
        tax_rate_val = state_entry[1] if state_entry else 0
        total = _total_buying_cost(budget, tax_rate_val)
        estimated_costs["total_estimated"] = _format_eur(total)

    return tasks, estimated_costs


def _total_buying_cost(budget: int, tax_rate: float) -> float:
    """Transfer tax plus notary, land registry and agent fees, in euros."""
    notary_pct = COST_DEFAULTS.notary_fee_percent
    registry_pct = COST_DEFAULTS.land_registry_fee_percent
    agent_pct = COST_DEFAULTS.agent_commission_percent
    return budget * ((tax_rate + notary_pct + registry_pct + agent_pct) / 100)


def _matches_conditions(
    conditions: dict[str, Any] | None, answers: QuestionnaireAnswers
) -> bool:
    """Check if a set of conditions matches the questionnaire answers.

    Used for both step-level and task-level conditional inclusion.
    """
    if conditions is None:
        return True

    for field, valid_values in conditions.items():
        answer_value = getattr(answers, field, None)
        # If the answer is None, the condition cannot be satisfied — exclude
        # the step/task. Every conditioned field (financing_type, property_use,
        # has_german_residency) is always provided for new journeys; None only
        # occurs for legacy journeys that predate the field.
        if answer_value is None:
            return False

        # Handle enum values
        if hasattr(answer_value, "value"):
            answer_value = answer_value.value

        # Handle boolean conditions
        if isinstance(valid_values, bool):
            if answer_value != valid_values:
                return False
        # Handle list of valid values
        elif isinstance(valid_values, list):
            if answer_value not in valid_values:
                return False

    return True


def _should_include_step(template: StepTemplate, answers: QuestionnaireAnswers) -> bool:
    """Check if a step should be included based on questionnaire answers."""
    return _matches_conditions(template.conditions, answers)


_BUYING_TEMPLATES_BY_VERSION: dict[int, list[StepTemplate]] = {
    1: STEP_TEMPLATES,
    2: BUYING_STEP_TEMPLATES_V2,
    3: BUYING_STEP_TEMPLATES_V3,
}

# The v2 buying-costs template drives the cost estimate shown in v3 step 1.
_V2_BUYING_COSTS_TEMPLATE = next(
    t for t in BUYING_STEP_TEMPLATES_V2 if t.content_key == "buying_costs"
)


def _with_v3_defaults(answers: QuestionnaireAnswers) -> QuestionnaireAnswers:
    """Fill the questions the v3 quick start no longer asks with defaults."""
    return answers.model_copy(
        update={
            "property_type": answers.property_type or V3_DEFAULT_PROPERTY_TYPE,
            "financing_type": answers.financing_type or V3_DEFAULT_FINANCING_TYPE,
        }
    )


def _v3_wording(text: str | None, answers: QuestionnaireAnswers) -> str | None:
    """Say "apartment" for apartments and "property" for every other type."""
    if text is None or answers.property_type == PropertyType.APARTMENT:
        return text
    return journey_i18n.property_wording(text, DEFAULT_LANGUAGE)


def _format_rate(rate: float, language: str) -> str:
    """A tax rate as written today in English ("3.5", "5.0"); "3,5", "5" in German."""
    if language == DEFAULT_LANGUAGE:
        return str(rate)
    return f"{rate:g}".replace(".", ",")


def _total_cost_note(
    budget: int | None, location: str | None, language: str
) -> str | None:
    """The cost estimate under "Calculate your total buying cost", or None.

    Needs a known state; with a budget (0 counts as none) it gives the total
    on top of the price, otherwise the state's transfer tax rate.
    """
    state_entry = STATE_RATES.get(location or "")
    if not state_entry:
        return None
    state, rate = state_entry
    if budget:
        total = _total_buying_cost(budget, rate)
        return journey_i18n.note(
            "total_cost_with_budget",
            language,
            total=format_eur(total, language, decimals=0),
            budget=format_eur(budget, language, decimals=0),
            state=state,
        )
    return journey_i18n.note(
        "transfer_tax_rate", language, state=state, rate=_format_rate(rate, language)
    )


def _personalize_total_cost(
    template: StepTemplate, answers: QuestionnaireAnswers
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """Personalize the v3 "Know your total cost" step with budget and state.

    Reuses the v2 cost arithmetic with the v3 fallback labels. A budget of 0
    counts as no budget.
    """
    budget = answers.budget_euros or None
    answers = answers.model_copy(update={"budget_euros": budget})
    cost_template = replace(
        _V2_BUYING_COSTS_TEMPLATE, estimated_costs=template.estimated_costs
    )
    _, estimated_costs = _personalize_buying_costs(cost_template, answers)
    tasks = [dict(task) for task in template.tasks]
    cost_note = _total_cost_note(budget, answers.property_location, DEFAULT_LANGUAGE)
    if cost_note:
        tasks[0]["description"] = cost_note
    return tasks, estimated_costs


def _resolve_buying_version(journey_version: int | None) -> int:
    """Return the template version for a new buying journey."""
    version = journey_version or CURRENT_BUYING_JOURNEY_VERSION
    if version not in _BUYING_TEMPLATES_BY_VERSION:
        raise ValueError(f"Unknown buying journey version {version}")
    return version


def _add_steps(
    session: Session,
    journey: Journey,
    templates: list[StepTemplate],
    answers: QuestionnaireAnswers,
    *,
    is_rental: bool,
    is_v3: bool,
) -> list[JourneyStep]:
    """Create the journey's steps and tasks from templates, without committing.

    Steps and tasks are filtered by the answers (buying journeys only) and v3
    wording and cost personalisation are applied. Returns the created steps.
    """
    created: list[JourneyStep] = []
    step_number_map: dict[int, int] = {}  # Original -> New step number
    current_step = 0

    for template in templates:
        if not is_rental and not _should_include_step(template, answers):
            continue

        current_step += 1
        assert template.step_number not in step_number_map, (
            f"Duplicate template step_number {template.step_number} — "
            "only one branch should be included per journey"
        )
        step_number_map[template.step_number] = current_step

        # Map prerequisites to new step numbers
        prerequisites: list[int] | None = None
        if template.prerequisites:
            mapped_prereqs = [
                step_number_map.get(p)
                for p in template.prerequisites
                if p in step_number_map
            ]
            if mapped_prereqs:
                prerequisites = [p for p in mapped_prereqs if p is not None]

        # Personalize buying costs step with user's budget and state
        tasks_data = template.tasks
        step_estimated_costs = template.estimated_costs
        if not is_rental and template.content_key == "buying_costs":
            tasks_data, step_estimated_costs = _personalize_buying_costs(
                template, answers
            )
        elif is_v3 and template.content_key == "total_cost":
            tasks_data, step_estimated_costs = _personalize_total_cost(
                template, answers
            )

        step_title = template.title
        step_description: str | None = template.description
        if is_v3:
            step_title = _v3_wording(step_title, answers) or step_title
            step_description = _v3_wording(step_description, answers)

        step = JourneyStep(
            journey_id=journey.id,
            step_number=current_step,
            phase=template.phase,
            title=step_title,
            description=step_description,
            estimated_duration_days=template.estimated_duration_days,
            content_key=template.content_key,
            prerequisites=prerequisites,
            related_laws=template.related_laws,
            estimated_costs=step_estimated_costs,
            is_personalised=template.conditions is not None,
        )
        session.add(step)
        session.flush()
        created.append(step)

        # Create tasks for this step, filtering by task-level conditions
        task_order = 0
        for task_data in tasks_data:
            if not is_rental and not _matches_conditions(
                task_data.get("conditions"), answers
            ):
                continue
            # Resolve task_category: explicit template value takes precedence,
            # then resource_url presence implies resource, otherwise action.
            explicit_category = task_data.get("task_category")
            if explicit_category:
                resolved_category = TaskCategory(explicit_category)
            elif task_data.get("resource_url"):
                resolved_category = TaskCategory.RESOURCE
            else:
                resolved_category = TaskCategory.ACTION

            task_title = task_data["title"]
            if is_v3:
                task_title = _v3_wording(task_title, answers) or task_title

            task = JourneyTask(
                step_id=step.id,
                order=task_order,
                title=task_title,
                is_required=task_data.get("is_required", True),
                description=task_data.get("description"),
                resource_url=task_data.get("resource_url"),
                resource_type=task_data.get("resource_type"),
                task_category=resolved_category,
                task_key=task_data.get("task_key"),
            )
            session.add(task)
            task_order += 1

    return created


def generate_journey(
    session: Session,
    user_id: uuid.UUID,
    title: str,
    answers: QuestionnaireAnswers,
    journey_version: int | None = None,
) -> Journey:
    """Generate a personalized journey based on questionnaire answers.

    Args:
        session: Database session.
        user_id: User's UUID.
        title: Journey title.
        answers: Questionnaire answers for personalization.
        journey_version: Buying template version. Defaults to the current
            version (v3); older versions exist so legacy behaviour stays testable.
            Ignored for rental journeys.

    Returns:
        Created Journey with generated steps.
    """
    is_rental = answers.journey_type == JourneyType.RENTAL
    buying_version = _resolve_buying_version(journey_version)
    is_v3 = not is_rental and buying_version >= 3
    if is_v3:
        answers = _with_v3_defaults(answers)
    # Residency is no longer asked; the column stays non-null.
    has_german_residency = bool(answers.has_german_residency)

    if is_rental:
        journey = Journey(
            user_id=user_id,
            journey_type=JourneyType.RENTAL,
            title=title or "My Rental Journey",
            property_location=answers.property_location,
            is_first_time_buyer=answers.is_first_time_buyer,
            has_german_residency=has_german_residency,
            budget_euros=answers.budget_euros,
            target_purchase_date=answers.target_purchase_date,
            current_phase=JourneyPhase.RENTAL_SEARCH,
            started_at=datetime.now(timezone.utc),
        )
    else:
        # Create the journey, pre-filling property_goals from questionnaire so
        # Research Step 1 "Define Your Property Goals" loads with the type already
        # selected.
        journey = Journey(
            user_id=user_id,
            journey_type=JourneyType.BUYING,
            title=title or "My Property Journey",
            property_type=answers.property_type,
            property_location=answers.property_location,
            financing_type=answers.financing_type,
            is_first_time_buyer=answers.is_first_time_buyer,
            has_german_residency=has_german_residency,
            budget_euros=answers.budget_euros,
            target_purchase_date=answers.target_purchase_date,
            property_use=answers.property_use,
            started_at=datetime.now(timezone.utc),
            journey_version=buying_version,
            property_goals={
                "preferred_property_type": answers.property_type.value
                if answers.property_type
                else None,
                "budget_min_euros": answers.budget_min_euros,
                "budget_max_euros": answers.budget_euros,
                "property_use": answers.property_use,
                "preferred_area": answers.preferred_area,
            },
        )
    session.add(journey)
    session.flush()  # Get journey ID

    # Rental journeys always use RENTAL_STEP_TEMPLATES. New buying journeys use
    # the current version (v3). Journeys created on v1 or v2 are moved onto v3
    # by upgrade_legacy_buying_journey when they are next opened.
    if is_rental:
        templates = RENTAL_STEP_TEMPLATES
    else:
        templates = _BUYING_TEMPLATES_BY_VERSION[buying_version]
    _add_steps(session, journey, templates, answers, is_rental=is_rental, is_v3=is_v3)

    session.commit()
    session.refresh(journey)
    return journey


# ---------------------------------------------------------------------------
# Moving v1/v2 buying journeys onto the v3 plan
# ---------------------------------------------------------------------------

# Legacy step content_key -> v3 step content_key that covers the same ground.
# Used to re-point documents and evaluations linked to a legacy step. A legacy
# key mapped to a financing step falls back to the other financing branch
# (cash vs mortgage) when the journey only has one of them.
_LEGACY_TO_V3_STEP: dict[str, str] = {
    # v1
    "research_goals": "total_cost",
    "market_research": "total_cost",
    "property_search": "find_and_evaluate",
    "property_evaluation": "find_and_evaluate",
    "buying_costs": "total_cost",
    "finance_check": "financing_ready",
    "mortgage_preapproval": "financing_ready",
    "mortgage_comparison": "financing_ready",
    "proof_of_funds": "funds_ready",
    "documents_prep": "financing_ready",
    "due_diligence": "paperwork_and_offer",
    "make_offer": "paperwork_and_offer",
    "choose_notary": "notary_contract",
    "review_contract": "notary_contract",
    "loan_commitment": "notary_contract",
    "notary_signing": "notary_contract",
    "payment": "payment_transfer",
    "transfer_tax": "payment_transfer",
    "ownership_transfer": "keys_registration",
    "rental_landlord_law": "find_and_evaluate",
    "rental_yield_analysis": "find_and_evaluate",
    "rental_property_management": "keys_registration",
    "rental_tax_strategy": "keys_registration",
    "ownership_registration": "keys_registration",
    "ownership_insurance": "keys_registration",
    "ownership_management": "keys_registration",
    "ownership_tax_finance": "keys_registration",
    "rental_operations_setup": "keys_registration",
    # v2 (merged steps; the rest share v1 keys)
    "property_goals_and_market": "total_cost",
    "find_and_evaluate_property": "find_and_evaluate",
    "secure_financing": "financing_ready",
    "due_diligence_and_offer": "paperwork_and_offer",
    "notary_and_contract": "notary_contract",
    "payment_and_transfer_tax": "payment_transfer",
    "registration_and_insurance": "keys_registration",
    "management_and_finance_setup": "keys_registration",
}

_FINANCING_STEP_KEYS = ("financing_ready", "funds_ready")

# v3 step -> legacy steps whose completion means the v3 step's required tasks
# are done. Every listed legacy step present in the journey must be completed.
_V3_STEP_DONE_WHEN: dict[str, tuple[str, ...]] = {
    "total_cost": ("buying_costs",),
    "financing_ready": ("mortgage_preapproval", "secure_financing"),
    "funds_ready": ("proof_of_funds",),
    "find_and_evaluate": ("property_evaluation", "find_and_evaluate_property"),
    "paperwork_and_offer": ("due_diligence", "make_offer", "due_diligence_and_offer"),
    "notary_contract": ("notary_signing",),
    "payment_transfer": ("payment", "transfer_tax", "payment_and_transfer_tax"),
    "keys_registration": ("ownership_transfer",),
}

# v3 task_key -> legacy tasks that mean the same. Each inner tuple is a group
# of alternatives (title prefixes); the v3 task counts as done when every group
# has a completed legacy task.
_V3_TASK_DONE_WHEN: dict[str, tuple[tuple[str, ...], ...]] = {
    TOTAL_COST_TASK_KEY: (("Calculate Grunderwerbsteuer",),),
    "gather_documents": (
        ("Gather salary statements",),
        ("Check your SCHUFA credit score", "Request your SCHUFA credit report"),
    ),
    "get_financing_confirmation": (("Receive Finanzierungsbestätigung",),),
    "get_proof_of_funds": (("Request a proof of funds letter",),),
    "plan_funds_transfer": (("Plan your funds transfer",),),
    "shortlist_listings": (("Schedule and attend viewings",),),
    EVALUATION_TASK_KEY: (("Run evaluation calculator",),),
    "check_mietspiegel": (("Look up local Mietspiegel",),),
    "read_grundbuch_energieausweis": (
        ("Check the Grundbuchauszug", "Request Grundbuchauszug"),
        ("Review the Energieausweis", "Review Energieausweis"),
    ),
    "read_teilungserklaerung": (("Review HOA documents",),),
    "send_offer": (("Submit written offer",),),
    "read_draft_contract": (
        ("Review all terms and conditions",),
        ("Clarify any questions with notary",),
    ),
    "get_binding_loan_offer": (("Receive the formal loan commitment",),),
    "sign_contract": (("Sign the Kaufvertrag",),),
    "pay_transfer_tax": (("Pay Grunderwerbsteuer",),),
    "pay_purchase_price": (("Transfer purchase price",),),
    "collect_keys": (("Obtain all property keys", "Collect keys from seller"),),
    "check_grundbuch_entry": (
        ("Receive updated Grundbuchauszug", "Confirm Grundbuch"),
    ),
    "arrange_insurance_grundsteuer": (
        ("Arrange Wohngebäudeversicherung",),
        ("Set up Grundsteuer payment", "Register for Grundsteuer"),
    ),
}


def needs_v3_upgrade(journey: Journey) -> bool:
    """True for active buying journeys still on the v1 or v2 step templates."""
    return (
        journey.journey_type == JourneyType.BUYING
        and journey.is_active is not False
        and (journey.journey_version or 1) < CURRENT_BUYING_JOURNEY_VERSION
    )


def _budget_in_range(value: object) -> int | None:
    """A saved budget if it passes today's validation, else None."""
    if isinstance(value, bool) or not isinstance(value, int):
        return None
    return value if 0 <= value <= MAX_BUDGET_EUROS else None


def _answers_from_journey(journey: Journey) -> QuestionnaireAnswers:
    """Rebuild the questionnaire answers from what the journey saved."""
    goals = journey.property_goals or {}
    location = (journey.property_location or "").strip().upper()
    # Legacy rows predate the budget cap; drop out-of-range values rather
    # than fail validation (which would retry the upgrade on every read).
    budget = _budget_in_range(journey.budget_euros)
    budget_min = _budget_in_range(goals.get("budget_min_euros"))
    if budget_min is not None and budget is not None and budget_min > budget:
        budget_min = None
    area = goals.get("preferred_area")
    return QuestionnaireAnswers.model_validate(
        {
            "journey_type": JourneyType.BUYING,
            "property_type": journey.property_type,
            "property_location": location if location in GERMAN_STATE_CODES else None,
            "preferred_area": area[:100] if isinstance(area, str) else None,
            "financing_type": journey.financing_type,
            "is_first_time_buyer": journey.is_first_time_buyer,
            "has_german_residency": journey.has_german_residency,
            "budget_euros": budget,
            "budget_min_euros": budget_min,
            "target_purchase_date": journey.target_purchase_date,
            "property_use": journey.property_use
            if journey.property_use in ("live_in", "rent_out")
            else None,
        }
    )


def _normalise(title: str) -> str:
    return " ".join(title.casefold().split())


def _legacy_done_task(
    groups: tuple[tuple[str, ...], ...], done_tasks: list[JourneyTask]
) -> datetime | None:
    """Return when the matching legacy tasks were done, or None if not all are."""
    latest: datetime | None = None
    for alternatives in groups:
        prefixes = [_normalise(p) for p in alternatives]
        match = next(
            (
                t
                for t in done_tasks
                if any(_normalise(t.title).startswith(p) for p in prefixes)
            ),
            None,
        )
        if match is None:
            return None
        stamp = match.completed_at or datetime.now(timezone.utc)
        latest = stamp if latest is None or stamp > latest else latest
    return latest


def _legacy_steps_done(v3_key: str, legacy_steps: list[JourneyStep]) -> bool:
    """True when every legacy step that covers this v3 step was completed."""
    keys = _V3_STEP_DONE_WHEN.get(v3_key, ())
    covering = [s for s in legacy_steps if s.content_key in keys]
    return bool(covering) and all(s.status == StepStatus.COMPLETED for s in covering)


def _legacy_completed_at(
    v3_key: str, legacy_steps: list[JourneyStep], journey: Journey
) -> datetime | None:
    """When the legacy work behind a v3 step was finished, if recorded."""
    keys = _V3_STEP_DONE_WHEN.get(v3_key, ())
    stamps = [
        s.completed_at
        for s in legacy_steps
        if s.content_key in keys and s.completed_at is not None
    ]
    if stamps:
        return max(stamps)
    return journey.completed_at


def _target_step(
    legacy_key: str | None, steps_by_key: dict[str, JourneyStep]
) -> JourneyStep | None:
    """The v3 step that takes over a legacy step's documents and evaluations."""
    v3_key = _LEGACY_TO_V3_STEP.get(legacy_key or "")
    if v3_key is None:
        return None
    if v3_key in _FINANCING_STEP_KEYS:
        return next(
            (steps_by_key[k] for k in _FINANCING_STEP_KEYS if k in steps_by_key), None
        )
    return steps_by_key.get(v3_key)


def _set_step_status_from_tasks(step: JourneyStep, tasks: list[JourneyTask]) -> None:
    """Apply the v3 completion rule to a freshly created step."""
    action_tasks = [t for t in tasks if t.task_category == TaskCategory.ACTION]
    required = [t for t in action_tasks if t.is_required] or action_tasks
    done = [t for t in action_tasks if t.is_completed]
    if not done:
        return
    stamps = [t.completed_at for t in done if t.completed_at is not None]
    step.started_at = min(stamps) if stamps else datetime.now(timezone.utc)
    if required and all(t.is_completed for t in required):
        step.status = StepStatus.COMPLETED
        step.completed_at = max(stamps) if stamps else datetime.now(timezone.utc)
    else:
        step.status = StepStatus.IN_PROGRESS


def upgrade_legacy_buying_journey(session: Session, journey_id: uuid.UUID) -> bool:
    """Move a v1/v2 buying journey onto the v3 plan, in place and idempotently.

    The journey row (title, location, budget, dates, answers) is kept. Its
    legacy steps and tasks are replaced by v3 steps generated from the saved
    answers. Ticked tasks that mean the same as a v3 task, legacy steps that
    were completed, and a linked property evaluation carry over. Documents and
    evaluations linked to a legacy step are re-pointed to the v3 step that
    covers it, or unlinked when none does.

    The journey row is locked for the upgrade and its version re-checked, so
    concurrent requests upgrade it once. Commits on success.

    Returns:
        True if the journey was upgraded, False if there was nothing to do.
    """
    journey = session.exec(
        select(Journey)
        .where(Journey.id == journey_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    ).first()
    if journey is None or not needs_v3_upgrade(journey):
        session.commit()  # release the row lock
        return False

    legacy_steps = list(
        session.exec(
            select(JourneyStep)
            .where(JourneyStep.journey_id == journey.id)
            .options(selectinload(JourneyStep.tasks))  # type: ignore[arg-type]
        ).all()
    )
    legacy_step_ids = [s.id for s in legacy_steps]
    legacy_key_by_id = {s.id: s.content_key for s in legacy_steps}
    done_tasks = [
        t
        for s in legacy_steps
        for t in s.tasks
        if t.is_completed and t.task_category == TaskCategory.ACTION
    ]
    journey_was_complete = journey.completed_at is not None

    evaluations: list[PropertyEvaluation] = []
    documents: list[Document] = []
    if legacy_step_ids:
        evaluations = list(
            session.exec(
                select(PropertyEvaluation).where(
                    PropertyEvaluation.journey_step_id.in_(legacy_step_ids)  # type: ignore[union-attr]
                )
            ).all()
        )
        documents = list(
            session.exec(
                select(Document).where(
                    Document.journey_step_id.in_(legacy_step_ids)  # type: ignore[union-attr]
                )
            ).all()
        )

    answers = _with_v3_defaults(_answers_from_journey(journey))
    new_steps = _add_steps(
        session,
        journey,
        BUYING_STEP_TEMPLATES_V3,
        answers,
        is_rental=False,
        is_v3=True,
    )
    steps_by_key = {s.content_key: s for s in new_steps}

    # Re-point links before the legacy steps go, so ON DELETE SET NULL never
    # fires on a row we can place. Evaluations belong to the evaluate step.
    evaluate_step = steps_by_key.get("find_and_evaluate")
    for evaluation in evaluations:
        evaluation.journey_step_id = evaluate_step.id if evaluate_step else None
        session.add(evaluation)
    for document in documents:
        target = _target_step(
            legacy_key_by_id.get(document.journey_step_id), steps_by_key
        )
        document.journey_step_id = target.id if target else None
        session.add(document)

    # Carry progress over.
    now = datetime.now(timezone.utc)
    for step in new_steps:
        tasks = list(
            session.exec(
                select(JourneyTask)
                .where(JourneyTask.step_id == step.id)
                .order_by(JourneyTask.order)  # type: ignore[arg-type]
            ).all()
        )
        step_done = journey_was_complete or _legacy_steps_done(
            step.content_key, legacy_steps
        )
        for task in tasks:
            done_at: datetime | None = None
            if journey_was_complete or (step_done and task.is_required):
                # Keep the original date so the activity timeline doesn't
                # show months-old work as finished today.
                done_at = (
                    _legacy_completed_at(step.content_key, legacy_steps, journey) or now
                )
            elif task.task_key == EVALUATION_TASK_KEY and evaluations:
                done_at = max(e.created_at or now for e in evaluations)
            matchers = _V3_TASK_DONE_WHEN.get(task.task_key or "")
            if done_at is None and matchers:
                done_at = _legacy_done_task(matchers, done_tasks)
            if done_at is not None:
                task.is_completed = True
                task.completed_at = done_at
                session.add(task)
        _set_step_status_from_tasks(step, tasks)
        session.add(step)

    for legacy_step in legacy_steps:
        session.delete(legacy_step)

    journey.journey_version = CURRENT_BUYING_JOURNEY_VERSION
    next_step = next(
        (
            s
            for s in new_steps
            if s.status not in (StepStatus.COMPLETED, StepStatus.SKIPPED)
        ),
        None,
    )
    if next_step is not None:
        journey.current_step_number = next_step.step_number
        journey.current_phase = next_step.phase
        journey.completed_at = None
    else:
        last = new_steps[-1]
        journey.current_step_number = last.step_number
        journey.current_phase = last.phase
        journey.completed_at = journey.completed_at or now
    session.add(journey)
    session.commit()
    session.expire(journey)
    return True


def _upgrade_if_legacy(session: Session, journey: Journey) -> bool:
    """Upgrade a legacy journey when it is loaded; never fail the read.

    A failed upgrade is rolled back and logged, and the journey keeps its
    legacy steps until the next attempt.
    """
    if not needs_v3_upgrade(journey):
        return False
    journey_id = journey.id
    try:
        return upgrade_legacy_buying_journey(session, journey_id)
    except Exception:
        session.rollback()
        logger.exception("Could not move journey %s onto the v3 plan", journey_id)
        return False


def get_journey(
    session: Session,
    journey_id: uuid.UUID,
    user_id: uuid.UUID,
) -> Journey:
    """Get a journey by ID, ensuring it belongs to the user.

    Args:
        session: Database session.
        journey_id: Journey UUID.
        user_id: User's UUID.

    Returns:
        Journey object.

    Raises:
        JourneyNotFoundError: If journey not found or doesn't belong to user.
    """
    statement = (
        select(Journey)
        .where(
            Journey.id == journey_id,
            Journey.user_id == user_id,
        )
        .options(selectinload(Journey.steps))
    )
    journey = session.exec(statement).first()
    if not journey:
        raise JourneyNotFoundError(f"Journey {journey_id} not found")
    if _upgrade_if_legacy(session, journey):
        journey = session.exec(
            statement.execution_options(populate_existing=True)
        ).first()
        if not journey:
            raise JourneyNotFoundError(f"Journey {journey_id} not found")
    return journey


def get_user_journeys(
    session: Session,
    user_id: uuid.UUID,
    active_only: bool = True,
) -> list[Journey]:
    """Get all journeys for a user.

    Args:
        session: Database session.
        user_id: User's UUID.
        active_only: If True, only return active journeys.

    Returns:
        List of Journey objects.
    """
    statement = select(Journey).where(Journey.user_id == user_id)
    if active_only:
        statement = statement.where(Journey.is_active == True)  # noqa: E712
    statement = statement.order_by(Journey.created_at.desc()).options(
        selectinload(Journey.steps)
    )
    journeys = list(session.exec(statement).all())
    upgraded = [j for j in journeys if _upgrade_if_legacy(session, j)]
    if upgraded:
        journeys = list(
            session.exec(statement.execution_options(populate_existing=True)).all()
        )
    return journeys


def get_step(
    session: Session,
    journey_id: uuid.UUID,
    step_id: uuid.UUID,
) -> JourneyStep:
    """Get a specific step.

    Args:
        session: Database session.
        journey_id: Journey UUID.
        step_id: Step UUID.

    Returns:
        JourneyStep object.

    Raises:
        StepNotFoundError: If step not found.
    """
    statement = select(JourneyStep).where(
        JourneyStep.id == step_id,
        JourneyStep.journey_id == journey_id,
    )
    step = session.exec(statement).first()
    if not step:
        raise StepNotFoundError(f"Step {step_id} not found")
    return step


def update_step_status(
    session: Session,
    journey: Journey,
    step_id: uuid.UUID,
    new_status: StepStatus,
) -> JourneyStep:
    """Update a step's status.

    Args:
        session: Database session.
        journey: Journey object.
        step_id: Step UUID.
        new_status: New status to set.

    Returns:
        Updated JourneyStep.

    Raises:
        StepNotFoundError: If step not found.
        InvalidStepTransitionError: If prerequisites not met.
    """
    step = get_step(session, journey.id, step_id)

    # Check prerequisites if starting or completing
    if new_status in (StepStatus.IN_PROGRESS, StepStatus.COMPLETED):
        if step.prerequisites:
            prereq_steps: list[int] = step.prerequisites
            for prereq_num in prereq_steps:
                prereq_statement = select(JourneyStep).where(
                    JourneyStep.journey_id == journey.id,
                    JourneyStep.step_number == prereq_num,
                )
                prereq = session.exec(prereq_statement).first()
                if prereq and prereq.status != StepStatus.COMPLETED:
                    raise InvalidStepTransitionError(
                        f"Prerequisite step {prereq_num} must be completed first"
                    )

    # Update timestamps
    now = datetime.now(timezone.utc)
    if new_status == StepStatus.IN_PROGRESS and not step.started_at:
        step.started_at = now
    elif new_status == StepStatus.COMPLETED:
        step.completed_at = now

    step.status = new_status
    session.add(step)

    # Update journey's current step if progressing
    if new_status == StepStatus.COMPLETED:
        next_step = _get_next_incomplete_step(session, journey)
        if next_step:
            journey.current_step_number = next_step.step_number
            journey.current_phase = next_step.phase
        else:
            # Journey complete
            journey.completed_at = now
        session.add(journey)

    session.commit()
    session.refresh(step)
    return step


def update_task_status(
    session: Session,
    step: JourneyStep,
    task_id: uuid.UUID,
    is_completed: bool,
    journey: Journey,
) -> JourneyTask:
    """Update a task's completion status.

    Automatically syncs the parent step status:
    - First task checked on a not_started step → in_progress
    - All tasks completed → completed (advances journey)
    - Task unchecked on a completed step → in_progress

    Args:
        session: Database session.
        step: JourneyStep object.
        task_id: Task UUID.
        is_completed: New completion status.
        journey: Journey object for step advancement on completion.

    Returns:
        Updated JourneyTask.

    Raises:
        JourneyError: If task not found.
    """
    statement = select(JourneyTask).where(
        JourneyTask.id == task_id,
        JourneyTask.step_id == step.id,
    )
    task = session.exec(statement).first()
    if not task:
        raise JourneyError(f"Task {task_id} not found")

    now = datetime.now(timezone.utc)
    task.is_completed = is_completed
    task.completed_at = now if is_completed else None
    session.add(task)

    # Sync step status based on task completion
    _sync_step_status_from_tasks(session, step, task, journey)

    session.commit()
    session.refresh(task)
    return task


def _sync_step_status_from_tasks(
    session: Session,
    step: JourneyStep,
    updated_task: JourneyTask,
    journey: Journey | None,
) -> None:
    """Sync step status based on task completion state.

    Args:
        session: Database session.
        step: Parent step.
        updated_task: The task that was just updated (in-memory, not yet committed).
        journey: Journey object for advancing current step on completion.
    """
    # Load all sibling tasks
    all_tasks_stmt = select(JourneyTask).where(JourneyTask.step_id == step.id)
    all_tasks = list(session.exec(all_tasks_stmt).all())

    # Only action tasks count toward step completion — resource and warning
    # tasks are informational and do not gate step progression.
    action_tasks = [t for t in all_tasks if t.task_category == TaskCategory.ACTION]
    if not action_tasks:
        return

    def _is_done(t: JourneyTask) -> bool:
        # Use the in-memory state for the task that was just updated.
        return updated_task.is_completed if t.id == updated_task.id else t.is_completed

    # v3 steps are done once their required tasks are checked; optional tasks
    # never block. Earlier versions need every action task.
    gating_tasks = action_tasks
    if _completes_on_required_tasks(journey):
        required_tasks = [t for t in action_tasks if t.is_required]
        gating_tasks = required_tasks or action_tasks

    all_complete = all(_is_done(t) for t in gating_tasks)
    any_complete = any(_is_done(t) for t in action_tasks)
    now = datetime.now(timezone.utc)

    if all_complete and step.status != StepStatus.COMPLETED:
        # All tasks done → mark step completed
        step.status = StepStatus.COMPLETED
        step.completed_at = now
        if not step.started_at:
            step.started_at = now
        session.add(step)

        # Advance journey to next step
        if journey:
            next_step = _get_next_incomplete_step(session, journey)
            if next_step:
                journey.current_step_number = next_step.step_number
                journey.current_phase = next_step.phase
            else:
                journey.completed_at = now
            session.add(journey)

    elif not all_complete and step.status == StepStatus.COMPLETED:
        # Task unchecked on a completed step → revert to in_progress
        step.status = StepStatus.IN_PROGRESS
        step.completed_at = None
        session.add(step)

        # Revert journey current step if needed
        if journey and journey.current_step_number > step.step_number:
            journey.current_step_number = step.step_number
            journey.current_phase = step.phase
            journey.completed_at = None
            session.add(journey)

    elif not any_complete and step.status == StepStatus.IN_PROGRESS:
        # All tasks unchecked on an in_progress step → revert to not_started
        step.status = StepStatus.NOT_STARTED
        step.started_at = None
        session.add(step)

    elif any_complete and step.status == StepStatus.NOT_STARTED:
        # First task checked → move to in_progress
        step.status = StepStatus.IN_PROGRESS
        step.started_at = now
        session.add(step)


def _completes_on_required_tasks(journey: Journey | None) -> bool:
    """True for journeys whose steps complete once required tasks are done (v3+)."""
    return journey is not None and (journey.journey_version or 1) >= 3


def sync_step_after_task_change(
    session: Session, step: JourneyStep, task: JourneyTask
) -> None:
    """Update the step and journey status after a task changed elsewhere.

    Used when another feature completes a task (e.g. saving an evaluation).
    """
    _sync_step_status_from_tasks(session, step, task, step.journey)


def _get_next_incomplete_step(
    session: Session,  # noqa: ARG001
    journey: Journey,
) -> JourneyStep | None:
    """Get the next incomplete step in the journey."""
    for step in journey.steps:  # steps are ordered by step_number via model definition
        if step.status not in (StepStatus.COMPLETED, StepStatus.SKIPPED):
            return step
    return None


def get_next_step(
    session: Session,
    journey: Journey,
) -> JourneyStep | None:
    """Get the next recommended step for a journey.

    Args:
        session: Database session.
        journey: Journey object.

    Returns:
        Next JourneyStep or None if journey is complete.
    """
    return _get_next_incomplete_step(session, journey)


def get_progress(
    session: Session,  # noqa: ARG001
    journey: Journey,
) -> dict[str, Any]:
    """Calculate journey progress.

    Args:
        session: Database session.
        journey: Journey object.

    Returns:
        Progress dictionary with stats.
    """
    steps = list(journey.steps)

    total_steps = len(steps)
    completed_steps = sum(1 for s in steps if s.status == StepStatus.COMPLETED)

    # Calculate by phase
    phases: dict[str, dict[str, int]] = {}
    for phase in JourneyPhase:
        phase_steps = [s for s in steps if s.phase == phase]
        phases[phase.value] = {
            "total": len(phase_steps),
            "completed": sum(
                1 for s in phase_steps if s.status == StepStatus.COMPLETED
            ),
        }

    # Estimate remaining days (only uncompleted/unskipped steps)
    remaining_steps = [
        s for s in steps if s.status not in (StepStatus.COMPLETED, StepStatus.SKIPPED)
    ]
    estimated_days = sum(s.estimated_duration_days or 0 for s in remaining_steps)

    # Total estimated duration across all steps (fixed target for progress gauge)
    total_estimated_days = sum(s.estimated_duration_days or 0 for s in steps)

    return {
        "journey_id": journey.id,
        "total_steps": total_steps,
        "completed_steps": completed_steps,
        "current_step_number": journey.current_step_number,
        "current_phase": journey.current_phase,
        "progress_percentage": (completed_steps / total_steps * 100)
        if total_steps > 0
        else 0,
        "estimated_days_remaining": estimated_days if estimated_days > 0 else None,
        "total_estimated_days": total_estimated_days
        if total_estimated_days > 0
        else None,
        "phases": phases,
    }


# ---------------------------------------------------------------------------
# Showing a plan in the reader's language
# ---------------------------------------------------------------------------


def _plan_copy(
    step: JourneyStep, journey: Journey, language: str
) -> dict[str, Any] | None:
    """The catalogue strings for a step read in a language other than English.

    None when the saved text is shown as it is: in English (the language the
    plan was saved in), and for steps the catalogue does not cover (rental and
    legacy buying plans).
    """
    if resolve_language(language) == DEFAULT_LANGUAGE:
        return None
    if journey.journey_type != JourneyType.BUYING or (
        (journey.journey_version or 1) < CURRENT_BUYING_JOURNEY_VERSION
    ):
        return None
    return journey_i18n.step_copy(step.content_key, language)


def _plan_wording(text: str, journey: Journey, language: str) -> str:
    """Catalogue text with "property" for plans that are not for an apartment.

    Plans saved without a property type were made for an apartment.
    """
    if journey.property_type in (None, PropertyType.APARTMENT):
        return text
    return journey_i18n.property_wording(text, language)


def localize_step(
    step: JourneyStep, journey: Journey, language: str
) -> tuple[str, str | None]:
    """A step's title and description in ``language``, else as saved."""
    copy = _plan_copy(step, journey, language)
    if copy is None:
        return step.title, step.description
    description = step.description
    if description is not None:
        description = _plan_wording(copy["description"], journey, language)
    return _plan_wording(copy["title"], journey, language), description


def localize_task(
    task: JourneyTask, step: JourneyStep, journey: Journey, language: str
) -> tuple[str, str | None]:
    """A task's title and description in ``language``, else as saved.

    Only tasks from the plan template have a task_key, so anything else keeps
    its saved text. The cost estimate is worked out again in ``language``
    from the plan's budget and state.
    """
    copy = _plan_copy(step, journey, language)
    title = copy["tasks"].get(task.task_key or "") if copy else None
    if title is None:
        return task.title, task.description
    description = task.description
    if description is not None and task.task_key == TOTAL_COST_TASK_KEY:
        location = (journey.property_location or "").strip().upper()
        budget = _budget_in_range(journey.budget_euros)
        description = _total_cost_note(budget, location, language) or description
    return _plan_wording(title, journey, language), description
