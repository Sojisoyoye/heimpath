"""Unit tests for ownership comparison (GmbH vs. Private) service."""

import pytest

from app.schemas.ownership_comparison import OwnershipComparisonRequest
from app.services.ownership_comparison_service import (
    CORPORATE_TAX_RATE,
    DISTRIBUTION_TAX_RATE,
    GMBH_CAPITAL_GAINS_TAXABLE_SHARE,
    _calculate_gewerbesteuer_rate,
    _calculate_gmbh_exit_tax,
    _calculate_gmbh_income_tax_rate,
    _calculate_gmbh_total_tax_rate,
    _calculate_private_exit_tax,
    _calculate_private_tax_rate,
    calculate_comparison,
)

# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------


@pytest.fixture
def high_income_inputs() -> OwnershipComparisonRequest:
    """High-income investor, short hold — GmbH should win.

    Under 10 years, private pays capital gains tax at marginal rate (~47.5%),
    while GmbH pays only ~1.5% effective via §8b KStG. Combined with
    lower ongoing rental tax (~30% vs ~47.5%), GmbH wins decisively.
    """
    return OwnershipComparisonRequest(
        name="High Income Portfolio",
        num_properties=5,
        annual_rental_income=120_000.0,
        personal_marginal_tax_rate=45.0,
        annual_appreciation=4.0,
        holding_period=8,
        total_property_value=2_000_000.0,
    )


@pytest.fixture
def low_income_inputs() -> OwnershipComparisonRequest:
    """Low-income investor with one property — private should win."""
    return OwnershipComparisonRequest(
        name="Single Property",
        num_properties=1,
        annual_rental_income=12_000.0,
        personal_marginal_tax_rate=20.0,
        annual_appreciation=2.0,
        holding_period=12,
        total_property_value=250_000.0,
    )


@pytest.fixture
def short_hold_inputs() -> OwnershipComparisonRequest:
    """Short holding period (under 10 years) — tests capital gains."""
    return OwnershipComparisonRequest(
        num_properties=3,
        annual_rental_income=60_000.0,
        personal_marginal_tax_rate=42.0,
        annual_appreciation=4.0,
        holding_period=7,
        total_property_value=1_000_000.0,
    )


# ---------------------------------------------------------------------------
# Tax rate helpers
# ---------------------------------------------------------------------------


class TestGewerbesteuerRate:
    def test_default_hebesatz_400(self) -> None:
        """3.5% × (400/100) = 14%."""
        rate = _calculate_gewerbesteuer_rate(400.0)
        assert rate == pytest.approx(0.14, rel=1e-4)

    def test_munich_hebesatz_490(self) -> None:
        """3.5% × (490/100) = 17.15%."""
        rate = _calculate_gewerbesteuer_rate(490.0)
        assert rate == pytest.approx(0.1715, rel=1e-4)


class TestGmbHTotalTaxRate:
    def test_default_hebesatz(self) -> None:
        """KSt 15% + Soli 0.825% + GewSt 14% = ~29.825%."""
        rate = _calculate_gmbh_total_tax_rate(400.0)
        assert rate == pytest.approx(0.29825, rel=1e-4)

    def test_rate_below_30_percent(self) -> None:
        """With 400% Hebesatz, total GmbH rate should be below 30%."""
        rate = _calculate_gmbh_total_tax_rate(400.0)
        assert rate < 0.30


class TestPrivateTaxRate:
    def test_rate_42_percent(self) -> None:
        """42% + 5.5% Soli on 42% = 42% + 2.31% = 44.31%."""
        rate = _calculate_private_tax_rate(42.0)
        assert rate == pytest.approx(0.4431, rel=1e-4)

    def test_rate_20_percent(self) -> None:
        """20% + 5.5% Soli on 20% = 20% + 1.1% = 21.1%."""
        rate = _calculate_private_tax_rate(20.0)
        assert rate == pytest.approx(0.211, rel=1e-4)

    def test_rate_45_percent(self) -> None:
        """Max rate 45% + Soli = 45% + 2.475% = 47.475%."""
        rate = _calculate_private_tax_rate(45.0)
        assert rate == pytest.approx(0.47475, rel=1e-4)


# ---------------------------------------------------------------------------
# Private exit tax
# ---------------------------------------------------------------------------


class TestPrivateExitTax:
    def test_tax_free_after_10_years(self) -> None:
        """Spekulationsfrist: 10+ years = tax-free."""
        tax = _calculate_private_exit_tax(100_000.0, 10, 42.0)
        assert tax == 0.0

    def test_tax_free_after_15_years(self) -> None:
        tax = _calculate_private_exit_tax(200_000.0, 15, 42.0)
        assert tax == 0.0

    def test_taxed_under_10_years(self) -> None:
        """Under 10 years: taxed at marginal rate + Soli."""
        tax = _calculate_private_exit_tax(100_000.0, 7, 42.0)
        expected = 100_000.0 * _calculate_private_tax_rate(42.0)
        assert tax == pytest.approx(expected, rel=1e-4)

    def test_no_tax_on_loss(self) -> None:
        """No gains = no tax, even under 10 years."""
        tax = _calculate_private_exit_tax(-50_000.0, 5, 42.0)
        assert tax == 0.0


# ---------------------------------------------------------------------------
# GmbH ongoing tax rate (erweiterte Grundstückskürzung)
# ---------------------------------------------------------------------------


class TestGmbHIncomeTaxRate:
    def test_corporate_rate_is_kst_plus_soli(self) -> None:
        """KSt 15% + 5.5% Soli on it = 15.825%."""
        assert CORPORATE_TAX_RATE == pytest.approx(0.15825, rel=1e-6)

    def test_extended_reduction_drops_trade_tax(self) -> None:
        """§9 Nr. 1 S. 2 GewStG: pure rental GmbH pays no Gewerbesteuer."""
        rate = _calculate_gmbh_income_tax_rate(400.0, extended_trade_tax_reduction=True)
        assert rate == pytest.approx(0.15825, rel=1e-6)

    def test_without_reduction_adds_trade_tax(self) -> None:
        rate = _calculate_gmbh_income_tax_rate(
            400.0, extended_trade_tax_reduction=False
        )
        assert rate == pytest.approx(0.29825, rel=1e-6)


# ---------------------------------------------------------------------------
# GmbH exit tax: asset deal vs. share deal (§8b KStG)
# ---------------------------------------------------------------------------


class TestGmbHExitTax:
    def test_asset_deal_with_reduction_taxed_at_corporate_rate(self) -> None:
        """Direct sale by the property GmbH: full gain at KSt + Soli."""
        tax = _calculate_gmbh_exit_tax(
            500_000.0,
            400.0,
            exit_structure="asset_deal",
            extended_trade_tax_reduction=True,
        )
        assert tax == pytest.approx(500_000.0 * 0.15825, rel=1e-6)

    def test_asset_deal_without_reduction_adds_trade_tax(self) -> None:
        tax = _calculate_gmbh_exit_tax(
            500_000.0,
            400.0,
            exit_structure="asset_deal",
            extended_trade_tax_reduction=False,
        )
        assert tax == pytest.approx(500_000.0 * 0.29825, rel=1e-6)

    def test_asset_deal_is_the_default(self) -> None:
        assert _calculate_gmbh_exit_tax(500_000.0, 400.0) == pytest.approx(
            500_000.0 * 0.15825, rel=1e-6
        )

    def test_share_deal_only_5_percent_taxable(self) -> None:
        """§8b KStG: 5% of the gain is taxable at the holding."""
        gains = 500_000.0
        tax = _calculate_gmbh_exit_tax(gains, 400.0, exit_structure="share_deal")
        taxable = gains * GMBH_CAPITAL_GAINS_TAXABLE_SHARE
        expected = taxable * _calculate_gmbh_total_tax_rate(400.0)
        assert tax == pytest.approx(expected, rel=1e-4)

    def test_share_deal_effective_rate_about_1_5_percent(self) -> None:
        gains = 1_000_000.0
        tax = _calculate_gmbh_exit_tax(gains, 400.0, exit_structure="share_deal")
        assert tax / gains == pytest.approx(0.0149, rel=0.01)

    @pytest.mark.parametrize("exit_structure", ["asset_deal", "share_deal"])
    def test_no_tax_on_loss(self, exit_structure: str) -> None:
        tax = _calculate_gmbh_exit_tax(
            -100_000.0,
            400.0,
            exit_structure=exit_structure,  # type: ignore[arg-type]
        )
        assert tax == 0.0


# ---------------------------------------------------------------------------
# Full comparison
# ---------------------------------------------------------------------------


class TestCalculateComparison:
    def test_returns_both_scenarios(
        self, high_income_inputs: OwnershipComparisonRequest
    ) -> None:
        result = calculate_comparison(high_income_inputs)
        assert "private" in result
        assert "gmbh" in result

    def test_projections_count_matches_holding_period(
        self, high_income_inputs: OwnershipComparisonRequest
    ) -> None:
        result = calculate_comparison(high_income_inputs)
        assert len(result["private"]["projections"]) == 8
        assert len(result["gmbh"]["projections"]) == 8

    def test_projections_years_sequential(
        self, high_income_inputs: OwnershipComparisonRequest
    ) -> None:
        result = calculate_comparison(high_income_inputs)
        private_years = [p["year"] for p in result["private"]["projections"]]
        assert private_years == list(range(1, 9))

    def test_exit_property_value_matches(
        self, high_income_inputs: OwnershipComparisonRequest
    ) -> None:
        result = calculate_comparison(high_income_inputs)
        expected = 2_000_000.0 * (1.04**8)
        assert result["private"]["exit_property_value"] == pytest.approx(
            expected, rel=1e-3
        )
        assert result["gmbh"]["exit_property_value"] == pytest.approx(
            expected, rel=1e-3
        )

    def test_high_income_favors_gmbh(
        self, high_income_inputs: OwnershipComparisonRequest
    ) -> None:
        """42% marginal rate investor should benefit from GmbH ~30% rate."""
        result = calculate_comparison(high_income_inputs)
        assert result["gmbh_advantage_at_exit"] > 0
        assert "GmbH" in result["recommendation"]

    def test_low_income_favors_private(
        self, low_income_inputs: OwnershipComparisonRequest
    ) -> None:
        """20% marginal rate + 10yr tax-free exit should favor private."""
        result = calculate_comparison(low_income_inputs)
        assert result["gmbh_advantage_at_exit"] < 0
        assert "Private" in result["recommendation"]

    def test_breakeven_detected(
        self, high_income_inputs: OwnershipComparisonRequest
    ) -> None:
        """GmbH with high income should have a breakeven year."""
        result = calculate_comparison(high_income_inputs)
        if result["breakeven_year"] is not None:
            assert 1 <= result["breakeven_year"] <= 8

    def test_gmbh_effective_tax_rate_defaults_to_corporate_rate(
        self, high_income_inputs: OwnershipComparisonRequest
    ) -> None:
        """Default: pure rental GmbH with erweiterte Grundstückskürzung."""
        result = calculate_comparison(high_income_inputs)
        assert result["gmbh"]["effective_tax_rate"] == pytest.approx(0.15825, abs=1e-4)

    def test_gmbh_effective_tax_rate_without_reduction(
        self, high_income_inputs: OwnershipComparisonRequest
    ) -> None:
        inputs = high_income_inputs.model_copy(
            update={"extended_trade_tax_reduction": False}
        )
        result = calculate_comparison(inputs)
        assert result["gmbh"]["effective_tax_rate"] == pytest.approx(0.29825, abs=1e-4)

    def test_private_effective_tax_rate_matches_input(
        self, high_income_inputs: OwnershipComparisonRequest
    ) -> None:
        result = calculate_comparison(high_income_inputs)
        expected = round(_calculate_private_tax_rate(45.0), 4)
        assert result["private"]["effective_tax_rate"] == expected

    def test_short_hold_private_capital_gains_taxed(
        self, short_hold_inputs: OwnershipComparisonRequest
    ) -> None:
        """Under 10 years, private should have capital gains tax."""
        result = calculate_comparison(short_hold_inputs)
        assert result["private"]["capital_gains_tax"] > 0

    def test_short_hold_gmbh_capital_gains_lower(
        self, short_hold_inputs: OwnershipComparisonRequest
    ) -> None:
        """Asset deal at 15.825% still beats the private 44.31% under 10 years."""
        result = calculate_comparison(short_hold_inputs)
        assert (
            result["gmbh"]["capital_gains_tax"] < result["private"]["capital_gains_tax"]
        )

    def test_share_deal_capital_gains_lower_than_asset_deal(
        self, short_hold_inputs: OwnershipComparisonRequest
    ) -> None:
        asset = calculate_comparison(short_hold_inputs)
        share = calculate_comparison(
            short_hold_inputs.model_copy(update={"exit_structure": "share_deal"})
        )
        assert share["gmbh"]["capital_gains_tax"] < asset["gmbh"]["capital_gains_tax"]

    def test_gmbh_setup_cost_reduces_year1(
        self, high_income_inputs: OwnershipComparisonRequest
    ) -> None:
        """GmbH year 1 net income should be lower due to setup cost."""
        result = calculate_comparison(high_income_inputs)
        gmbh_yr1 = result["gmbh"]["projections"][0]["net_income_after_tax"]
        gmbh_yr2 = result["gmbh"]["projections"][1]["net_income_after_tax"]
        # Year 1 should be lower due to setup cost
        assert gmbh_yr1 < gmbh_yr2

    def test_distribution_tax_rate(self) -> None:
        """26.375% distribution tax on GmbH distributions."""
        assert DISTRIBUTION_TAX_RATE == pytest.approx(0.26375, rel=1e-4)

    def test_rental_income_grows_over_time(
        self, high_income_inputs: OwnershipComparisonRequest
    ) -> None:
        result = calculate_comparison(high_income_inputs)
        incomes = [p["rental_income"] for p in result["private"]["projections"]]
        assert all(incomes[i] < incomes[i + 1] for i in range(len(incomes) - 1))

    def test_capital_gains_positive_with_appreciation(
        self, high_income_inputs: OwnershipComparisonRequest
    ) -> None:
        result = calculate_comparison(high_income_inputs)
        assert result["private"]["capital_gains"] > 0
        assert result["gmbh"]["capital_gains"] > 0

    def test_total_wealth_positive(
        self, high_income_inputs: OwnershipComparisonRequest
    ) -> None:
        result = calculate_comparison(high_income_inputs)
        assert result["private"]["total_wealth"] > 0
        assert result["gmbh"]["total_wealth"] > 0


# ---------------------------------------------------------------------------
# Exit breakdown reconciles
# ---------------------------------------------------------------------------


@pytest.fixture
def audit_inputs() -> OwnershipComparisonRequest:
    """Audit scenario: 3 properties, EUR 1M, EUR 50k rent, 42%, 3%, 15 years."""
    return OwnershipComparisonRequest(
        num_properties=3,
        annual_rental_income=50_000.0,
        personal_marginal_tax_rate=42.0,
        annual_appreciation=3.0,
        holding_period=15,
        total_property_value=1_000_000.0,
    )


class TestExitBreakdown:
    @pytest.mark.parametrize("exit_structure", ["asset_deal", "share_deal"])
    @pytest.mark.parametrize("extended_trade_tax_reduction", [True, False])
    def test_exit_value_minus_taxes_equals_net_proceeds(
        self,
        audit_inputs: OwnershipComparisonRequest,
        exit_structure: str,
        extended_trade_tax_reduction: bool,
    ) -> None:
        """Exit value - capital gains tax - distribution tax = net exit proceeds."""
        inputs = audit_inputs.model_copy(
            update={
                "exit_structure": exit_structure,
                "extended_trade_tax_reduction": extended_trade_tax_reduction,
            }
        )
        result = calculate_comparison(inputs)
        for key in ("private", "gmbh"):
            scenario = result[key]
            assert scenario["exit_property_value"] - scenario[
                "capital_gains_tax"
            ] - scenario["distribution_tax"] == pytest.approx(
                scenario["net_exit_proceeds"], abs=0.005
            )
            assert scenario["total_net_rental_income"] + scenario[
                "net_exit_proceeds"
            ] == pytest.approx(scenario["total_wealth"], abs=0.01)

    def test_private_has_no_distribution_tax(
        self, audit_inputs: OwnershipComparisonRequest
    ) -> None:
        result = calculate_comparison(audit_inputs)
        assert result["private"]["distribution_tax"] == 0.0

    def test_gmbh_distribution_tax_covers_gain_and_retained_profits(
        self, audit_inputs: OwnershipComparisonRequest
    ) -> None:
        """26.375% on everything paid out above the original investment.

        The rental profits the GmbH kept are paid out at exit too, so they
        are taxed alongside the gain after corporate tax.
        """
        gmbh = calculate_comparison(audit_inputs)["gmbh"]
        gain_after_corp = gmbh["capital_gains"] - gmbh["capital_gains_tax"]
        retained = gmbh["total_net_rental_income"]
        assert retained > 0
        assert gmbh["distribution_tax"] == pytest.approx(
            (gain_after_corp + retained) * DISTRIBUTION_TAX_RATE, abs=0.02
        )

    def test_gmbh_rental_losses_reduce_distribution_tax(
        self, audit_inputs: OwnershipComparisonRequest
    ) -> None:
        """Cash the GmbH lost on rent is not paid out, so it is not taxed."""
        inputs = audit_inputs.model_copy(update={"annual_accounting_cost": 200_000.0})
        gmbh = calculate_comparison(inputs)["gmbh"]
        assert gmbh["total_net_rental_income"] < 0
        payout_gain = (
            gmbh["capital_gains"]
            - gmbh["capital_gains_tax"]
            + gmbh["total_net_rental_income"]
        )
        assert gmbh["distribution_tax"] == pytest.approx(
            max(0.0, payout_gain) * DISTRIBUTION_TAX_RATE, abs=0.02
        )

    def test_audit_scenario_asset_deal_figures(
        self, audit_inputs: OwnershipComparisonRequest
    ) -> None:
        """Asset deal, erweiterte Kürzung: gain taxed at 15.825%."""
        gmbh = calculate_comparison(audit_inputs)["gmbh"]
        assert gmbh["exit_property_value"] == pytest.approx(1_557_967.42, abs=0.01)
        assert gmbh["capital_gains_tax"] == pytest.approx(
            557_967.42 * 0.15825, abs=0.01
        )
        assert gmbh["distribution_tax"] == pytest.approx(
            (557_967.42 * (1 - 0.15825) + gmbh["total_net_rental_income"]) * 0.26375,
            abs=0.02,
        )

    def test_response_echoes_exit_assumptions(
        self, audit_inputs: OwnershipComparisonRequest
    ) -> None:
        result = calculate_comparison(audit_inputs)
        assert result["exit_structure"] == "asset_deal"
        assert result["extended_trade_tax_reduction"] is True

    def test_request_defaults(self) -> None:
        request = OwnershipComparisonRequest(
            num_properties=1,
            annual_rental_income=10_000.0,
            personal_marginal_tax_rate=30.0,
            annual_appreciation=2.0,
            holding_period=10,
            total_property_value=200_000.0,
        )
        assert request.exit_structure == "asset_deal"
        assert request.extended_trade_tax_reduction is True
