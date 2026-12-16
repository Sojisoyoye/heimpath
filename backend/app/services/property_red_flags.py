"""Rule-based red flags for a property evaluation.

Each rule looks at the evaluation inputs/results and, when triggered, returns a
plain-English warning plus a concrete question to ask the seller or agent.
Rules only use data the evaluation already has (inputs, results and the
state-level market averages in ``market_data``); flags that need exposé
documents (Erbbaurecht, Sonderumlage, energy class) come later.

General information only — not financial, legal or tax advice.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Literal

from app.services.market_data import MARKET_DATA_BY_STATE

if TYPE_CHECKING:
    from app.services.property_evaluation_calculator import (
        EvaluationInputs,
        EvaluationResult,
    )

Severity = Literal["high", "warning", "info"]

# Thresholds (kept here so product can tune them in one place)
PRICE_FACTOR_WARNING = 25.0
PRICE_FACTOR_HIGH = 30.0
ABOVE_MARKET_WARNING = 0.20  # 20 % above state average price per m²
ABOVE_MARKET_HIGH = 0.40
NEGATIVE_CASHFLOW_HIGH_EUR = -200.0
NON_ALLOCABLE_SHARE_WARNING = 0.25  # non-allocable Hausgeld vs cold rent

_SEVERITY_ORDER: dict[str, int] = {"high": 0, "warning": 1, "info": 2}


@dataclass
class RedFlag:
    """A single evaluation warning."""

    code: str
    severity: Severity
    title: str
    detail: str
    ask: str
    # The figures in ``detail``, unformatted, so the app can show the flag in
    # the reader's language. Keys are single lower-case words (the app turns
    # snake_case keys into camelCase).
    values: dict[str, float] = field(default_factory=dict)


def _whole_euros(value: float) -> int:
    """Round half away from zero (-0.5 -> -1), the way the app shows money."""
    return int(math.copysign(math.floor(abs(value) + 0.5), value))


def _eur(value: float) -> str:
    """Format a euro amount without decimals, the app's English style (€1,234)."""
    return f"€{_whole_euros(value):,}"


def _negative_cashflow(res: EvaluationResult) -> RedFlag | None:
    cf = res.monthly_cashflow_after_tax
    # A cashflow that rounds to €0 reads as "pays for itself" in the verdict.
    if res.total_cold_rent_monthly <= 0 or _whole_euros(cf) >= 0:
        return None
    return RedFlag(
        code="negative_cashflow",
        severity="high" if cf <= NEGATIVE_CASHFLOW_HIGH_EUR else "warning",
        title="You pay in every month",
        detail=(
            f"After tax you would top up about {_eur(-cf)} a month "
            f"({_eur(-cf * 12)} a year) from your own pocket."
        ),
        ask=(
            "Can the price come down, can you put in more equity, or is the "
            "rent below market and likely to rise?"
        ),
        values={"monthly": _whole_euros(-cf), "yearly": _whole_euros(-cf * 12)},
    )


def _price_factor(res: EvaluationResult) -> RedFlag | None:
    factor = res.factor_cold_rent_vs_price
    if factor < PRICE_FACTOR_WARNING:
        return None
    return RedFlag(
        code="high_price_factor",
        severity="high" if factor >= PRICE_FACTOR_HIGH else "warning",
        title="Expensive compared with the rent",
        detail=(
            f"The price is {factor:.1f}× the annual cold rent "
            f"(gross yield {res.gross_rental_yield * 100:.1f}%). "
            f"Above {PRICE_FACTOR_WARNING:.0f}× rarely pays off as a rental."
        ),
        ask="What justifies the price: location, condition, or expected rent rises?",
        values={
            "factor": round(factor, 1),
            "yield": round(res.gross_rental_yield * 100, 1),
            "threshold": PRICE_FACTOR_WARNING,
        },
    )


def _above_market(res: EvaluationResult, state_code: str | None) -> RedFlag | None:
    market = MARKET_DATA_BY_STATE.get((state_code or "").upper())
    if not market or res.price_per_m2 <= 0:
        return None
    avg = float(market["avg_price_per_sqm"])
    premium = res.price_per_m2 / avg - 1
    if premium < ABOVE_MARKET_WARNING:
        return None
    return RedFlag(
        code="above_market_price",
        severity="high" if premium >= ABOVE_MARKET_HIGH else "warning",
        title="Priced above the regional average",
        detail=(
            f"{_eur(res.price_per_m2)}/m² is about {premium * 100:.0f}% above "
            f"the state average of {_eur(avg)}/m². Prime areas can justify "
            "this, but check recent sales nearby."
        ),
        ask="Which comparable apartments in the building or street sold recently, and for how much?",
        values={
            "price": _whole_euros(res.price_per_m2),
            "premium": round(premium * 100),
            "average": _whole_euros(avg),
        },
    )


def _rent_above_market(inp: EvaluationInputs, state_code: str | None) -> RedFlag | None:
    market = MARKET_DATA_BY_STATE.get((state_code or "").upper())
    if not market or inp.rent_per_m2 <= 0:
        return None
    rent_max = float(market["rent_range"]["max"])
    if inp.rent_per_m2 <= rent_max:
        return None
    return RedFlag(
        code="rent_above_market",
        severity="warning",
        title="Rent assumption looks optimistic",
        detail=(
            f"€{inp.rent_per_m2:.2f}/m² is above the typical range for the "
            f"state (up to €{rent_max:.2f}/m²). Rent caps (Mietpreisbremse) "
            "may also limit what you can charge."
        ),
        ask="Is the apartment rented today? Ask for the current lease and rent.",
        values={"rent": round(inp.rent_per_m2, 2), "max": round(rent_max, 2)},
    )


def _high_non_allocable(res: EvaluationResult) -> RedFlag | None:
    share = res.non_allocable_as_pct_of_cold_rent
    if share <= NON_ALLOCABLE_SHARE_WARNING:
        return None
    return RedFlag(
        code="high_non_allocable_costs",
        severity="warning",
        title="High costs you can't pass to the tenant",
        detail=(
            f"Non-allocable Hausgeld is {share * 100:.0f}% of the cold rent "
            f"({_eur(res.non_allocable_costs_monthly)} a month)."
        ),
        ask="Ask for the Wirtschaftsplan and the last Hausgeldabrechnung.",
        values={
            "share": round(share * 100),
            "monthly": _whole_euros(res.non_allocable_costs_monthly),
        },
    )


def _no_reserves_info(inp: EvaluationInputs, res: EvaluationResult) -> RedFlag | None:
    if inp.reserves_monthly > 0 or res.total_hausgeld_monthly <= 0:
        return None
    return RedFlag(
        code="reserves_unknown",
        severity="info",
        title="Check the building's repair fund",
        detail=(
            "No reserve contribution is entered. A thin Erhaltungsrücklage "
            "often leads to a special levy (Sonderumlage) later."
        ),
        ask=(
            "How big is the Erhaltungsrücklage, and were any Sonderumlagen "
            "decided in the last three owners' meetings?"
        ),
    )


def _over_financed(inp: EvaluationInputs) -> RedFlag | None:
    if inp.loan_pct_of_purchase <= 1.0:
        return None
    return RedFlag(
        code="over_financed",
        severity="warning",
        title="Financing more than the purchase price",
        detail=(
            f"The loan is {inp.loan_pct_of_purchase * 100:.0f}% of the price. "
            "Banks charge more for this and check income closely, especially "
            "for non-residents."
        ),
        ask="Get a written offer from at least two banks before you commit.",
        values={"loan": round(inp.loan_pct_of_purchase * 100)},
    )


def compute_red_flags(
    inp: EvaluationInputs,
    res: EvaluationResult,
    state_code: str | None = None,
) -> list[RedFlag]:
    """Return triggered red flags, most severe first."""
    candidates = [
        _negative_cashflow(res),
        _price_factor(res),
        _above_market(res, state_code),
        _rent_above_market(inp, state_code),
        _high_non_allocable(res),
        _over_financed(inp),
        _no_reserves_info(inp, res),
    ]
    flags = [flag for flag in candidates if flag is not None]
    return sorted(flags, key=lambda f: _SEVERITY_ORDER[f.severity])
