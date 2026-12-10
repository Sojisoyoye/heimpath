"""Ownership comparison (GmbH vs. Private) request/response schemas."""

import uuid
from datetime import datetime
from typing import TYPE_CHECKING, Literal

from pydantic import BaseModel, ConfigDict, Field

if TYPE_CHECKING:
    from app.models.ownership_comparison import OwnershipComparison


ExitStructure = Literal["asset_deal", "share_deal"]


class OwnershipComparisonRequest(BaseModel):
    """Request to calculate or save a GmbH vs. private ownership comparison."""

    name: str | None = Field(None, max_length=255)
    # Core inputs
    num_properties: int = Field(..., ge=1, le=50)
    annual_rental_income: float = Field(..., gt=0)
    personal_marginal_tax_rate: float = Field(..., ge=0, le=45)
    annual_appreciation: float = Field(..., ge=0, le=30)
    holding_period: int = Field(..., ge=1, le=30)
    total_property_value: float = Field(..., gt=0)
    # Advanced inputs with defaults
    building_share_percent: float = Field(default=70.0, ge=0, le=100)
    afa_rate_percent: float = Field(default=2.0, ge=0, le=10)
    annual_rent_increase_percent: float = Field(default=2.0, ge=0, le=20)
    gewerbesteuer_hebesatz: float = Field(default=400.0, ge=200, le=900)
    gmbh_setup_cost: float = Field(default=3500.0, ge=0)
    annual_accounting_cost: float = Field(default=4000.0, ge=0)
    # GmbH tax assumptions (optional, so older clients keep working)
    exit_structure: ExitStructure = Field(
        default="asset_deal",
        description=(
            "How the GmbH sells at exit: asset_deal (the property GmbH sells "
            "the property) or share_deal (a holding GmbH sells the shares of "
            "the property GmbH, §8b KStG)"
        ),
    )
    extended_trade_tax_reduction: bool = Field(
        default=True,
        description=(
            "Erweiterte Grundstückskürzung (§9 Nr. 1 S. 2 GewStG): a purely "
            "property-managing GmbH pays no Gewerbesteuer on rental profit"
        ),
    )


class YearProjection(BaseModel):
    """Single year projection for one ownership scenario."""

    year: int
    rental_income: float
    tax: float
    net_income_after_tax: float
    cumulative_net_income: float
    property_value: float


class ScenarioResult(BaseModel):
    """Calculated results for a single ownership scenario (private or GmbH)."""

    effective_tax_rate: float
    year1_tax: float
    year1_net_income: float
    total_net_rental_income: float
    exit_property_value: float
    capital_gains: float
    capital_gains_tax: float
    # Tax on paying the exit proceeds out to the shareholder (GmbH only)
    distribution_tax: float = 0.0
    net_exit_proceeds: float
    total_wealth: float
    projections: list[YearProjection]


class OwnershipComparisonResponse(BaseModel):
    """Pure calculation result for GmbH vs. private comparison."""

    private: ScenarioResult
    gmbh: ScenarioResult
    breakeven_year: int | None
    gmbh_advantage_at_exit: float
    recommendation: str
    # GmbH assumptions the result was calculated with
    exit_structure: ExitStructure = "asset_deal"
    extended_trade_tax_reduction: bool = True


class OwnershipComparisonSavedResponse(BaseModel):
    """Response for a saved ownership comparison with DB fields."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str | None = None
    share_id: str | None = None
    # Frozen inputs
    num_properties: int
    annual_rental_income: float
    personal_marginal_tax_rate: float
    annual_appreciation: float
    holding_period: int
    total_property_value: float
    building_share_percent: float
    afa_rate_percent: float
    annual_rent_increase_percent: float
    gewerbesteuer_hebesatz: float
    gmbh_setup_cost: float
    annual_accounting_cost: float
    # Key results
    private_total_wealth: float
    gmbh_total_wealth: float
    breakeven_year: int | None
    gmbh_advantage_at_exit: float
    recommendation: str
    # Full results as JSON
    results: dict
    created_at: datetime


def advantage_percent(private_wealth: float, gmbh_wealth: float) -> float | None:
    """Lead of the better structure over the other, in percent (1 decimal).

    None when the other structure's total wealth is not positive, where a
    percentage would be meaningless.
    """
    better, other = max(private_wealth, gmbh_wealth), min(private_wealth, gmbh_wealth)
    if other <= 0:
        return None
    return round((better - other) / other * 100, 1)


def recommended_structure(gmbh_advantage: float) -> str:
    """Structure the comparison favours: gmbh, private or similar."""
    if gmbh_advantage > 0:
        return "gmbh"
    if gmbh_advantage < 0:
        return "private"
    return "similar"


class OwnershipComparisonPublicResponse(BaseModel):
    """Public view of a shared ownership comparison: relative results only.

    No euro amounts and no assumptions. With the appreciation and holding
    period public, the exit proceeds and capital gains tax would give away
    the portfolio value, the personal tax rate and the trade-tax multiplier,
    and the rental income would approximate the rent. No ``id`` or
    ``share_id``.
    """

    name: str | None = None
    recommended_structure: Literal["gmbh", "private", "similar"]
    advantage_percent: float | None
    breakeven_year: int | None
    recommendation: str
    created_at: datetime

    @classmethod
    def from_model(
        cls, comparison: "OwnershipComparison"
    ) -> "OwnershipComparisonPublicResponse":
        """Build the public view from a saved OwnershipComparison row."""
        return cls.model_validate(
            {
                "name": comparison.name,
                "recommended_structure": recommended_structure(
                    float(comparison.gmbh_advantage_at_exit)
                ),
                "advantage_percent": advantage_percent(
                    float(comparison.private_total_wealth),
                    float(comparison.gmbh_total_wealth),
                ),
                "breakeven_year": comparison.breakeven_year,
                "recommendation": comparison.recommendation,
                "created_at": comparison.created_at,
            }
        )


class OwnershipComparisonSummary(BaseModel):
    """Summary for list views."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str | None = None
    share_id: str | None = None
    num_properties: int
    total_property_value: float
    private_total_wealth: float
    gmbh_total_wealth: float
    recommendation: str
    created_at: datetime


class OwnershipComparisonListResponse(BaseModel):
    """List of saved ownership comparisons."""

    data: list[OwnershipComparisonSummary]
    count: int
