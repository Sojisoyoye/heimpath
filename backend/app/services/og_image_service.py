"""Open Graph share images of shared calculations.

Cards are built from the *public* response schemas only, never from the
stored record, and use a generic title: the saved name may contain an
address, so it never appears on an image. Rendering lives in
``app.core.og_card``.
"""

from app.core.og_card import (
    MINUS,
    OG_HEIGHT,
    OG_WIDTH,
    OgCard,
    format_eur,
    format_pct_from_decimal,
    format_signed_eur,
    render_card,
    round_half_up,
)
from app.schemas.financing import FinancingAssessmentPublicResponse
from app.schemas.ownership_comparison import OwnershipComparisonPublicResponse
from app.schemas.property_evaluation import PropertyEvaluationPublicResponse

__all__ = [
    "MINUS",
    "OG_HEIGHT",
    "OG_WIDTH",
    "OgCard",
    "evaluation_card",
    "evaluation_verdict",
    "financing_card",
    "format_eur",
    "format_pct_from_decimal",
    "format_signed_eur",
    "is_owner_occupied",
    "ownership_card",
    "render_card",
    "round_half_up",
]


def is_owner_occupied(evaluation: PropertyEvaluationPublicResponse) -> bool:
    """No rent at all: the owner plans to live in the apartment."""
    return evaluation.total_cold_rent_monthly == 0 and evaluation.warm_rent_monthly == 0


def evaluation_verdict(evaluation: PropertyEvaluationPublicResponse) -> str:
    """Plain-language verdict from the before-tax monthly cashflow.

    Same wording and rounding as the headline of ``evaluationVerdict`` in
    the frontend's shared page. The figures differ on purpose: the image
    leaves the cashflow to the headline and shows the price per m² instead.
    """
    cashflow = format_signed_eur(evaluation.monthly_cashflow_pretax)
    if is_owner_occupied(evaluation):
        return f"Owning this apartment: {cashflow} a month before tax"
    if round_half_up(evaluation.monthly_cashflow_pretax) >= 0:
        return f"Rent covers costs and loan: {cashflow} a month before tax"
    return f"Rent does not cover costs and loan: {cashflow} a month before tax"


def evaluation_card(evaluation: PropertyEvaluationPublicResponse) -> OgCard:
    """Verdict card of a shared property evaluation (no name, no address)."""
    price = ("Purchase price", format_eur(evaluation.purchase_price))
    per_m2 = ("Price per m²", format_eur(evaluation.price_per_m2))
    if is_owner_occupied(evaluation):
        loan = ("Loan payment / month", format_eur(evaluation.monthly_debt_service))
        figures = (price, per_m2, loan)
    else:
        gross_yield = (
            "Gross rental yield",
            format_pct_from_decimal(evaluation.gross_rental_yield),
        )
        figures = (price, gross_yield, per_m2)
    return OgCard(
        kicker="Property evaluation",
        headline=evaluation_verdict(evaluation),
        figures=figures,
    )


def financing_card(assessment: FinancingAssessmentPublicResponse) -> OgCard:
    """Card of a shared mortgage eligibility check (no name)."""
    return OgCard(
        kicker="Mortgage eligibility check",
        headline=f"Chance of mortgage approval: {assessment.likelihood_label}",
        figures=(
            ("Eligibility score", f"{round_half_up(assessment.total_score)} / 100"),
            ("Max loan estimate", assessment.max_loan_band),
        ),
    )


def ownership_card(comparison: OwnershipComparisonPublicResponse) -> OgCard:
    """Card of a shared GmbH vs. private comparison (no name, no amounts)."""
    advantage = comparison.advantage_percent
    advantage_text = "Not meaningful" if advantage is None else f"{advantage:.1f} %"
    headlines = {
        "gmbh": "A GmbH comes out ahead at exit",
        "private": "Private ownership comes out ahead at exit",
        "similar": "GmbH and private ownership end up about even",
    }
    figures: tuple[tuple[str, str], ...] = (
        ("Advantage in total wealth", advantage_text),
    )
    # The break-even year compares rental cash flow only, before exit tax;
    # next to a private win it would read as a reason to pick the GmbH.
    if comparison.recommended_structure == "gmbh":
        breakeven = (
            f"Year {comparison.breakeven_year}"
            if comparison.breakeven_year is not None
            else "Not within the holding period"
        )
        figures += (("GmbH cash flow breaks even (before exit tax)", breakeven),)
    return OgCard(
        kicker="GmbH vs. private ownership",
        headline=headlines[comparison.recommended_structure],
        figures=figures,
    )
