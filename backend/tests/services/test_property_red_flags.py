"""Tests for rule-based property evaluation red flags."""

from app.services.property_evaluation_calculator import EvaluationInputs, calculate
from app.services.property_red_flags import compute_red_flags


def _inputs(**overrides) -> EvaluationInputs:
    """A Berlin flat similar to the staging walkthrough sample."""
    base = {
        "square_meters": 62.0,
        "purchase_price": 299_000.0,
        "rent_per_m2": 13.5,
        "parking_space_rent": 0.0,
        "broker_fee_rate": 0.0357,
        "notary_fee_rate": 0.015,
        "land_registry_fee_rate": 0.005,
        "property_transfer_tax_rate": 0.06,
        "base_allocable_costs": 180.0,
        "base_non_allocable_costs": 90.0,
        "reserves_monthly": 0.0,
        "loan_pct_of_purchase": 1.0,
        "interest_rate": 0.04,
        "initial_repayment_rate": 0.02,
        "personal_marginal_tax_rate": 0.42,
        "start_year": 2026,
        "analysis_years": 11,
    }
    base.update(overrides)
    return EvaluationInputs(**base)


def _codes(inp: EvaluationInputs, state: str | None = "BE") -> list[str]:
    return [f.code for f in compute_red_flags(inp, calculate(inp), state)]


def test_sample_flat_flags_negative_cashflow_and_price_factor() -> None:
    codes = _codes(_inputs())
    assert "negative_cashflow" in codes
    assert "high_price_factor" in codes
    assert "reserves_unknown" in codes


def test_flags_are_sorted_by_severity() -> None:
    inp = _inputs()
    flags = compute_red_flags(inp, calculate(inp), "BE")
    order = {"high": 0, "warning": 1, "info": 2}
    assert [order[f.severity] for f in flags] == sorted(
        order[f.severity] for f in flags
    )


def test_good_deal_has_no_high_flags() -> None:
    inp = _inputs(
        purchase_price=150_000.0,
        rent_per_m2=12.0,
        loan_pct_of_purchase=0.7,
        reserves_monthly=40.0,
    )
    flags = compute_red_flags(inp, calculate(inp), "BE")
    assert not [f for f in flags if f.severity == "high"]
    assert "negative_cashflow" not in [f.code for f in flags]


def test_above_market_price_uses_state_average() -> None:
    # 9,000 €/m² vs Berlin average 5,200 €/m²
    codes = _codes(_inputs(purchase_price=558_000.0), "BE")
    assert "above_market_price" in codes
    assert "above_market_price" not in _codes(_inputs(purchase_price=558_000.0), None)


def test_rent_above_market_range() -> None:
    assert "rent_above_market" in _codes(_inputs(rent_per_m2=25.0), "BE")


def test_over_financed_flag_for_110_percent_loan() -> None:
    assert "over_financed" in _codes(_inputs(loan_pct_of_purchase=1.1))
    assert "over_financed" not in _codes(_inputs(loan_pct_of_purchase=1.0))


def test_high_non_allocable_costs() -> None:
    assert "high_non_allocable_costs" in _codes(_inputs(base_non_allocable_costs=300.0))


def test_no_cashflow_flag_without_rent() -> None:
    assert "negative_cashflow" not in _codes(_inputs(rent_per_m2=0.0))


def test_total_splits_into_operating_cashflow_and_sale() -> None:
    res = calculate(_inputs())
    assert res.exit_net_sale_proceeds > 0
    assert res.total_operating_cf_after_tax < 0
    assert (
        abs(
            res.total_operating_cf_after_tax
            + res.exit_net_sale_proceeds
            - res.total_net_cf_after_tax
        )
        < 0.01
    )


def _cashflow_flag(cf: float):
    """The negative-cashflow rule for a result with the given monthly cashflow."""
    from types import SimpleNamespace

    from app.services.property_red_flags import _negative_cashflow

    res = SimpleNamespace(monthly_cashflow_after_tax=cf, total_cold_rent_monthly=500.0)
    return _negative_cashflow(res)  # type: ignore[arg-type]


def test_cashflow_that_rounds_to_zero_raises_no_flag() -> None:
    """The verdict says "pays for itself" below 50 cents; no flag contradicts it."""
    assert _cashflow_flag(-0.4) is None
    assert _cashflow_flag(-0.49) is None


def test_cashflow_flag_rounds_half_away_from_zero_like_the_app() -> None:
    flag = _cashflow_flag(-0.5)
    assert flag is not None
    assert "about €1 a month (€6 a year)" in flag.detail

    flag = _cashflow_flag(-89.5)
    assert flag is not None
    assert "about €90 a month (€1,074 a year)" in flag.detail

    flag = _cashflow_flag(-89.165)
    assert flag is not None
    assert "about €89 a month (€1,070 a year)" in flag.detail


def test_flags_carry_their_figures_for_translation() -> None:
    inp = _inputs()
    flags = {f.code: f for f in compute_red_flags(inp, calculate(inp), "BE")}
    cashflow = flags["negative_cashflow"]
    assert set(cashflow.values) == {"monthly", "yearly"}
    assert f"€{int(cashflow.values['monthly']):,} a month" in cashflow.detail
    assert set(flags["high_price_factor"].values) == {"factor", "yield", "threshold"}
    assert flags["reserves_unknown"].values == {}
    # Keys stay single words so the app's camelCase conversion leaves them.
    for flag in flags.values():
        assert all(key.isalpha() and key.islower() for key in flag.values)
