"""Cards and rendering of Open Graph share images."""

from datetime import datetime, timezone
from io import BytesIO
from typing import Any

import pytest
from PIL import Image

from app.core import og_card
from app.schemas.financing import FinancingAssessmentPublicResponse
from app.schemas.ownership_comparison import OwnershipComparisonPublicResponse
from app.schemas.property_evaluation import PropertyEvaluationPublicResponse
from app.services import og_image_service
from app.services.og_image_service import MINUS, OgCard


def _evaluation(**overrides: Any) -> PropertyEvaluationPublicResponse:
    values: dict[str, Any] = {
        "name": "Sonnenallee 100, 12045 Berlin",
        "created_at": datetime(2026, 12, 1, tzinfo=timezone.utc),
        "square_meters": 60.0,
        "purchase_price": 300_000.0,
        "price_per_m2": 5_000.0,
        "total_closing_costs": 36_000.0,
        "total_investment": 336_000.0,
        "total_cold_rent_monthly": 720.0,
        "warm_rent_monthly": 900.0,
        "total_hausgeld_monthly": 250.0,
        "non_allocable_costs_monthly": 90.0,
        "loan_percent": 80.0,
        "interest_rate_percent": 3.5,
        "monthly_debt_service": 1_100.0,
        "gross_rental_yield": 0.0288,
        "factor_cold_rent_vs_price": 34.7,
        "monthly_cashflow_pretax": -470.4,
    }
    values.update(overrides)
    return PropertyEvaluationPublicResponse.model_validate(values)


class TestFormatting:
    @pytest.mark.parametrize(
        ("amount", "expected"),
        [
            (85.4, "+85 €"),
            (-240.0, f"{MINUS}240 €"),
            (0.2, "0 €"),
            (-1_234.6, f"{MINUS}1.235 €"),
            # Half up like Math.round in the frontend, not banker's rounding
            (2.5, "+3 €"),
            (-2.5, f"{MINUS}2 €"),
            (84.5, "+85 €"),
        ],
    )
    def test_signed_eur(self, amount: float, expected: str) -> None:
        assert og_image_service.format_signed_eur(amount) == expected

    def test_eur_groups_thousands(self) -> None:
        assert og_image_service.format_eur(300_000) == "300.000 €"

    def test_pct_from_decimal(self) -> None:
        assert og_image_service.format_pct_from_decimal(0.048) == "4.80 %"


class TestEvaluationVerdict:
    def test_negative_cashflow_says_rent_falls_short(self) -> None:
        verdict = og_image_service.evaluation_verdict(_evaluation())
        assert verdict == (
            f"Rent does not cover costs and loan: {MINUS}470 € a month before tax"
        )

    def test_positive_cashflow_says_rent_covers(self) -> None:
        verdict = og_image_service.evaluation_verdict(
            _evaluation(monthly_cashflow_pretax=85.0)
        )
        assert verdict == "Rent covers costs and loan: +85 € a month before tax"

    def test_owner_occupied_shows_monthly_result(self) -> None:
        evaluation = _evaluation(
            total_cold_rent_monthly=0.0,
            warm_rent_monthly=0.0,
            gross_rental_yield=0.0,
            monthly_cashflow_pretax=-1_440.0,
        )
        assert og_image_service.evaluation_verdict(evaluation) == (
            f"Owning this apartment: {MINUS}1.440 € a month before tax"
        )
        card = og_image_service.evaluation_card(evaluation)
        assert [label for label, _ in card.figures] == [
            "Purchase price",
            "Price per m²",
            "Loan payment / month",
        ]


class TestCardsLeaveOutTheName:
    def test_evaluation(self) -> None:
        card = og_image_service.evaluation_card(_evaluation())
        assert card.kicker == "Property evaluation"
        assert "Sonnenallee" not in repr(card)
        assert len(card.figures) == 3

    def test_financing(self) -> None:
        card = og_image_service.financing_card(
            FinancingAssessmentPublicResponse.model_validate(
                {
                    "name": "Hauptstr. 5 mortgage",
                    "total_score": 72.4,
                    "likelihood_label": "Good",
                    "max_loan_band": "€300k–€350k",
                    "created_at": datetime(2026, 12, 1, tzinfo=timezone.utc),
                }
            )
        )
        assert "Hauptstr" not in repr(card)
        assert card.headline == "Chance of mortgage approval: Good"
        assert dict(card.figures)["Eligibility score"] == "72 / 100"

    def test_ownership(self) -> None:
        card = og_image_service.ownership_card(
            OwnershipComparisonPublicResponse.model_validate(
                {
                    "name": "Portfolio Hauptstr.",
                    "recommended_structure": "gmbh",
                    "advantage_percent": 12.34,
                    "breakeven_year": 7,
                    "recommendation": "A GmbH is better in the long run.",
                    "created_at": datetime(2026, 12, 1, tzinfo=timezone.utc),
                }
            )
        )
        assert "Hauptstr" not in repr(card)
        assert dict(card.figures) == {
            "Advantage in total wealth": "12.3 %",
            "GmbH cash flow breaks even (before exit tax)": "Year 7",
        }

    @pytest.mark.parametrize("structure", ["private", "similar"])
    def test_ownership_hides_break_even_unless_gmbh_is_ahead(
        self, structure: str
    ) -> None:
        """A cash flow break-even year next to a private win would mislead."""
        card = og_image_service.ownership_card(
            OwnershipComparisonPublicResponse.model_validate(
                {
                    "name": "Portfolio",
                    "recommended_structure": structure,
                    "advantage_percent": 4.2,
                    "breakeven_year": 7,
                    "recommendation": "Private ownership is more tax-efficient.",
                    "created_at": datetime(2026, 12, 1, tzinfo=timezone.utc),
                }
            )
        )
        assert dict(card.figures) == {"Advantage in total wealth": "4.2 %"}


class TestRender:
    @pytest.mark.parametrize(
        "card",
        [
            og_image_service.evaluation_card(_evaluation()),
            OgCard(
                kicker="Free calculator",
                headline="Property cost calculator for Germany",
                subline="Transfer tax, notary, land registry and agent fees",
            ),
            OgCard(kicker="Glossary", headline="word " * 60),
            OgCard(kicker="Glossary", headline=""),
            OgCard(kicker="Glossary", headline="Grundstücks" * 12),
        ],
        ids=["figures", "subline", "overflowing-headline", "empty", "long-word"],
    )
    def test_renders_small_og_png(self, card: OgCard) -> None:
        png = og_image_service.render_card(card)
        image = Image.open(BytesIO(png))
        assert image.size == (og_image_service.OG_WIDTH, og_image_service.OG_HEIGHT)
        assert image.format == "PNG"
        assert len(png) < 100_000


class TestFitHeadline:
    def test_empty_headline_has_no_lines(self) -> None:
        _, lines = og_card._fit_headline("", 3)
        assert lines == []

    def test_long_word_is_cut_to_the_card_width(self) -> None:
        font, lines = og_card._fit_headline("Grundstücks" * 12, 2)
        assert len(lines) == 1
        assert lines[0].endswith("…")
        assert font.getlength(lines[0]) <= og_card._CONTENT_WIDTH

    def test_too_many_lines_end_with_an_ellipsis(self) -> None:
        font, lines = og_card._fit_headline("word " * 60, 2)
        assert len(lines) == 2
        assert lines[-1].endswith("…")
        assert all(font.getlength(line) <= og_card._CONTENT_WIDTH for line in lines)
