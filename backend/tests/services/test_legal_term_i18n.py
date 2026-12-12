"""Rule-based legal-term notes are read in the reader's language (task #323)."""

from app.schemas.translation import LegalTermWarning, RiskLevel
from app.services.legal_term_i18n import (
    _explanations,
    localize_warning_dicts,
    localize_warnings,
    term_explanation,
)
from app.services.translation_service import GERMAN_LEGAL_TERMS


def test_every_flagged_term_has_a_german_explanation() -> None:
    terms = {term for term, *_ in GERMAN_LEGAL_TERMS}
    assert set(_explanations("de")) == terms


def test_english_keeps_the_saved_text() -> None:
    assert term_explanation("Grundbuch", "Saved text.", "en") == "Saved text."
    assert term_explanation("Grundbuch", "Saved text.", None) == "Saved text."


def test_german_uses_the_catalogue_and_falls_back() -> None:
    assert term_explanation("Notar", "x", "de").startswith("Bei Immobiliengeschäften")
    assert term_explanation("Unbekannt", "Saved text.", "de") == "Saved text."


def test_localize_warning_dicts_keeps_other_fields() -> None:
    saved = [
        {
            "original_term": "Eigenkapital",
            "translated_term": "equity capital",
            "risk_level": "medium",
            "explanation": "Own funds for property purchase.",
            "page_number": 2,
        }
    ]
    [warning] = localize_warning_dicts(saved, "de")
    assert warning["explanation"] == (
        "Eigene Mittel für den Immobilienkauf. Deutsche Banken verlangen meist 20–30 %."
    )
    assert {k: v for k, v in warning.items() if k != "explanation"} == {
        k: v for k, v in saved[0].items() if k != "explanation"
    }
    assert saved[0]["explanation"] == "Own funds for property purchase."


def test_localize_warnings_models() -> None:
    warning = LegalTermWarning(
        original_term="Kaufvertrag",
        translated_term="purchase agreement",
        risk_level=RiskLevel.HIGH,
        explanation="Legal contract for property purchase.",
    )
    [german] = localize_warnings([warning], "de")
    assert german.explanation.startswith("Vertrag über den Kauf der Immobilie")
    assert localize_warnings([warning], "en") == [warning]
