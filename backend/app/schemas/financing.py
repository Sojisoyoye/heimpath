"""Financing eligibility assessment request/response schemas."""

import uuid
from datetime import datetime
from typing import TYPE_CHECKING, Literal

from pydantic import BaseModel, ConfigDict, Field

if TYPE_CHECKING:
    from app.models.financing import FinancingAssessment


class FinancingAssessmentCreate(BaseModel):
    """Request to create a financing eligibility assessment."""

    name: str | None = Field(None, max_length=255)
    employment_status: Literal[
        "permanent", "fixed_term", "self_employed", "freelance", "civil_servant"
    ] = Field(..., description="Current employment type")
    employment_years: int = Field(
        ..., ge=0, le=50, description="Years in current employment"
    )
    monthly_net_income: float = Field(
        ..., gt=0, description="Monthly net income in EUR"
    )
    monthly_debt: float = Field(
        ..., ge=0, description="Monthly debt obligations in EUR"
    )
    available_down_payment: float = Field(
        ..., ge=0, description="Available down payment in EUR"
    )
    schufa_rating: Literal[
        "excellent", "good", "acceptable", "sufficient", "insufficient", "unknown"
    ] = Field(..., description="SCHUFA NextGen Score rating category")
    residency_status: Literal[
        "german_citizen",
        "eu_citizen",
        "permanent_resident",
        "temporary_resident",
        "non_eu",
        "non_resident",
    ] = Field(..., description="Residency or citizenship status")


class FinancingAssessmentResponse(BaseModel):
    """Full response for a saved financing assessment."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str | None = None
    share_id: str | None = None
    # Inputs
    employment_status: str
    employment_years: int
    monthly_net_income: float
    monthly_debt: float
    available_down_payment: float
    schufa_rating: str
    residency_status: str
    # Score breakdown
    employment_score: float
    income_ratio_score: float
    down_payment_score: float
    schufa_score: float
    residency_score: float
    years_bonus_score: float
    # Results
    total_score: float
    likelihood_label: str
    # Estimates
    max_loan_estimate: float
    recommended_down_payment_percent: float
    expected_rate_min: float
    expected_rate_max: float
    ltv_ratio: float
    # Advisory
    strengths: list[str]
    improvements: list[str]
    document_checklist: list[str]
    created_at: datetime


LOAN_BAND_STEP_EUR = 50_000


def _format_band_edge(amount: int) -> str:
    """€0, €250k, or millions from €1M up, e.g. €1.0M, €1.05M."""
    if amount == 0:
        return "€0"
    if amount < 1_000_000:
        return f"€{amount // 1000}k"
    millions = f"{amount / 1_000_000:.2f}".rstrip("0")
    if millions.endswith("."):
        millions += "0"
    return f"€{millions}M"


def loan_estimate_band(max_loan_estimate: float) -> str:
    """Coarse €50k band for a loan estimate.

    E.g. 212_000 -> "€200k–€250k", 1_020_000 -> "€1.0M–€1.05M". Shared links show this band instead of the exact estimate, which is a
    fixed multiple of the applicant's income after debts.
    """
    lower = int(max(max_loan_estimate, 0) // LOAN_BAND_STEP_EUR) * LOAN_BAND_STEP_EUR
    upper = lower + LOAN_BAND_STEP_EUR
    return f"{_format_band_edge(lower)}–{_format_band_edge(upper)}"


class FinancingAssessmentPublicResponse(BaseModel):
    """Public view of a shared financing assessment.

    Only the overall result: name, total score, likelihood label, a coarse
    max-loan band and the creation date. The exact loan estimate (a multiple
    of income after debts), the per-factor scores (which reveal the SCHUFA
    and residency bands), the document checklist (employment type and
    residency), the applicant's inputs and the advice are never returned.
    No ``id`` or ``share_id``.
    """

    name: str | None = None
    total_score: float
    likelihood_label: str
    max_loan_band: str
    created_at: datetime

    @classmethod
    def from_model(
        cls, assessment: "FinancingAssessment"
    ) -> "FinancingAssessmentPublicResponse":
        """Build the public view from a stored assessment."""
        return cls.model_validate(
            {
                "name": assessment.name,
                "total_score": assessment.total_score,
                "likelihood_label": assessment.likelihood_label,
                "max_loan_band": loan_estimate_band(
                    float(assessment.max_loan_estimate)
                ),
                "created_at": assessment.created_at,
            }
        )


class FinancingAssessmentSummary(BaseModel):
    """Summary for list views."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str | None = None
    share_id: str | None = None
    total_score: float
    likelihood_label: str
    max_loan_estimate: float
    created_at: datetime


class FinancingAssessmentListResponse(BaseModel):
    """List of saved financing assessments."""

    data: list[FinancingAssessmentSummary]
    count: int
