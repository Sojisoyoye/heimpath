"""Property evaluation calculator request/response schemas."""

import dataclasses
import typing
import uuid
from datetime import datetime
from typing import TYPE_CHECKING, Any

from pydantic import BaseModel, ConfigDict, Field, create_model

from app.constants.calculator import PROPERTY_PRICE_MAX_EUR, SQUARE_METERS_MAX
from app.services.property_evaluation_calculator import (
    AnnualCashflowRow,
    EvaluationResult,
)

if TYPE_CHECKING:
    from app.models.property_evaluation import PropertyEvaluation

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _pydantic_from_dataclass(
    dc_cls: type,
    model_name: str,
    *,
    exclude_fields: set[str] | None = None,
    overrides: dict[str, tuple] | None = None,
) -> type[BaseModel]:
    """Create a Pydantic model mirroring a dataclass's field definitions.

    Uses ``typing.get_type_hints()`` to resolve forward-ref annotations
    (from ``__future__ import annotations`` in the calculator module).
    """
    exclude = exclude_fields or set()
    hints = typing.get_type_hints(dc_cls)
    field_defs: dict[str, tuple] = {}

    for f in dataclasses.fields(dc_cls):
        if f.name in exclude:
            continue
        default = (
            f.default
            if f.default is not dataclasses.MISSING
            else (
                f.default_factory()
                if f.default_factory is not dataclasses.MISSING
                else ...
            )
        )
        field_defs[f.name] = (hints[f.name], default)

    if overrides:
        field_defs.update(overrides)

    return create_model(
        model_name,
        __config__=ConfigDict(from_attributes=True),
        **field_defs,
    )


# ---------------------------------------------------------------------------
# /calculate endpoint schemas
# ---------------------------------------------------------------------------


class PropertyEvaluationCalculateRequest(BaseModel):
    """Flat request model for the /calculate endpoint.

    All percent-scale values (e.g. broker_fee_percent=3.57 means 3.57%).
    Every field has a default so the frontend only sends what it has.
    """

    # Property details
    address: str = ""
    state_code: str | None = Field(default=None, max_length=2)
    square_meters: float = Field(default=0.0, le=SQUARE_METERS_MAX)
    purchase_price: float = Field(default=0.0, le=PROPERTY_PRICE_MAX_EUR)
    rent_per_m2: float = 0.0
    parking_space_rent: float = 0.0

    # Transaction cost rates (percent scale, e.g. 3.57)
    broker_fee_percent: float = 3.57
    notary_fee_percent: float = 1.5
    land_registry_fee_percent: float = 0.5
    property_transfer_tax_percent: float = 5.0

    # Monthly management costs (EUR/month)
    base_allocable_costs: float = 0.0
    property_tax_monthly: float = 0.0
    base_non_allocable_costs: float = 0.0
    reserves_monthly: float = 0.0

    # Depreciation (percent scale)
    building_share_percent: float = 70.0
    afa_rate_percent: float = 2.0

    # Financing (percent scale)
    loan_percent: float = 100.0
    interest_rate_percent: float = 4.0
    initial_repayment_rate_percent: float = 2.0

    # Tax (percent scale)
    personal_taxable_income: float = 0.0
    marginal_tax_rate_percent: float = 42.0

    # Growth assumptions (percent scale)
    cost_increase_percent: float = 2.0
    rent_increase_percent: float = 2.0
    value_increase_percent: float = 2.0
    equity_interest_percent: float = 5.0

    # Renovation
    renovation_year: int = 0
    renovation_cost: float = 0.0

    # Analysis configuration
    start_year: int = Field(default_factory=lambda: datetime.now().year)
    analysis_years: int = 11


AnnualCashflowRowResponse = _pydantic_from_dataclass(
    AnnualCashflowRow,
    "AnnualCashflowRowResponse",
)

PropertyEvaluationCalculateResponse = _pydantic_from_dataclass(
    EvaluationResult,
    "PropertyEvaluationCalculateResponse",
    exclude_fields={"annual_rows"},
    overrides={
        "annual_rows": (list[AnnualCashflowRowResponse], []),
        # False when the caller has no pass: multi-year fields are zeroed and
        # only the top red flag is included (task #312).
        "full_report": (bool, True),
        "hidden_red_flags": (int, 0),
    },
)


# ---------------------------------------------------------------------------
# CRUD schemas
# ---------------------------------------------------------------------------


class PropertyEvaluationCreate(BaseModel):
    name: str | None = Field(None, max_length=255)
    journey_step_id: uuid.UUID | None = None
    inputs: dict = Field(..., description="Full PropertyEvaluationState from frontend")


class PropertyEvaluationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str | None = None
    share_id: str | None = None
    journey_step_id: uuid.UUID | None = None
    purchase_price: float
    square_meters: float
    state_code: str | None = None
    cashflow_after_tax: float
    gross_rental_yield: float
    return_on_equity: float
    is_positive_cashflow: bool
    inputs: dict
    results: dict
    created_at: datetime


class PropertyEvaluationSummary(BaseModel):
    """One row of the "Your properties" table.

    Red-flag counts follow the free/pass split: without a pass they cover the
    top flag only, and ``red_flags_hidden`` says how many more the pass shows
    (the same count /calculate returns as ``hidden_red_flags``).
    """

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str | None = None
    share_id: str | None = None
    address: str | None = None
    purchase_price: float
    square_meters: float = 0.0
    state_code: str | None = None
    cashflow_after_tax: float
    gross_rental_yield: float
    is_positive_cashflow: bool
    # None when the row's figures can't be computed.
    cash_needed: float | None = None
    red_flags_high: int | None = None
    red_flags_total: int | None = None
    red_flags_hidden: int | None = None
    created_at: datetime


class PropertyEvaluationPublicResponse(BaseModel):
    """Public view of a shared property evaluation.

    Property-level figures only: size, price, closing costs, rent, running
    costs, financing terms, yield and cashflow before tax. Leaves out the
    address, the owner's taxable income and tax rate, every after-tax figure
    and the year-by-year table (which carries the owner's adjusted taxable
    income). No ``id`` or ``share_id``.
    """

    name: str | None = None
    created_at: datetime
    # Purchase
    square_meters: float
    purchase_price: float
    price_per_m2: float
    total_closing_costs: float
    total_investment: float
    # Rent and running costs (monthly)
    total_cold_rent_monthly: float
    warm_rent_monthly: float
    total_hausgeld_monthly: float
    non_allocable_costs_monthly: float
    # Financing terms
    loan_percent: float
    interest_rate_percent: float
    monthly_debt_service: float
    # Returns (before tax)
    gross_rental_yield: float
    factor_cold_rent_vs_price: float
    monthly_cashflow_pretax: float

    @classmethod
    def from_model(
        cls, evaluation: "PropertyEvaluation"
    ) -> "PropertyEvaluationPublicResponse":
        """Build the public view from a stored evaluation."""
        results: dict[str, Any] = getattr(evaluation, "results", None) or {}
        inputs: dict[str, Any] = getattr(evaluation, "inputs", None) or {}
        financing: dict[str, Any] = inputs.get("financing") or {}
        result_keys = (
            "price_per_m2",
            "total_closing_costs",
            "total_investment",
            "total_cold_rent_monthly",
            "warm_rent_monthly",
            "total_hausgeld_monthly",
            "non_allocable_costs_monthly",
            "monthly_debt_service",
            "gross_rental_yield",
            "factor_cold_rent_vs_price",
            "monthly_cashflow_pretax",
        )
        return cls.model_validate(
            {
                "name": evaluation.name,
                "created_at": evaluation.created_at,
                "square_meters": evaluation.square_meters,
                "purchase_price": evaluation.purchase_price,
                # Same defaults as property_evaluation_service._inputs_from_dict
                "loan_percent": financing.get("loan_percent", 100.0),
                "interest_rate_percent": financing.get("interest_rate_percent", 4.0),
                **{key: results.get(key, 0.0) for key in result_keys},
            }
        )


class PropertyEvaluationListResponse(BaseModel):
    data: list[PropertyEvaluationSummary]
    count: int
    # Saved-evaluation allowance: None = unlimited (paid plan)
    limit: int | None = None
    remaining: int | None = None
