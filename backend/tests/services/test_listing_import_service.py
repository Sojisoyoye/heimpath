"""Tests for listing import (extraction from listing text / exposé PDF)."""

import asyncio

import pytest

from app.services import listing_import_service as svc

LISTING_TEXT = """Schöne 2-Zimmer-Wohnung in Neukölln, Sonnenallee 100, 12045 Berlin.
Kaufpreis: 299.000 €. Wohnfläche ca. 62 m². Hausgeld 270 € monatlich,
davon nicht umlagefähig 90 €. Käuferprovision 3,57 % inkl. MwSt.
Baujahr 1910, Energieeffizienzklasse F. Objekt-ID 151234567."""


def test_normalise_drops_unknown_state_and_implausible_values() -> None:
    result = svc.normalise_extraction(
        {
            "state_code": "xx",
            "purchase_price_eur": 12,  # implausible
            "living_space_sqm": 62,
            "broker_fee_percent": 35,  # implausible
            "notes": [],
        }
    )
    assert result.state_code is None
    assert result.purchase_price_eur is None
    assert result.broker_fee_percent is None
    assert result.living_space_sqm == 62


def test_normalise_uppercases_valid_state() -> None:
    assert svc.normalise_extraction({"state_code": "be"}).state_code == "BE"


def test_short_text_rejected() -> None:
    with pytest.raises(ValueError):
        asyncio.run(svc.extract_listing("too short"))


def test_unconfigured_ai_raises_unavailable(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(svc, "_get_anthropic_client", lambda: None)
    with pytest.raises(svc.ListingImportUnavailableError) as exc:
        asyncio.run(svc.extract_listing(LISTING_TEXT))
    # User-facing wording, no "not configured" developer jargon
    assert str(exc.value) == svc.UNAVAILABLE_MESSAGE
    assert "configured" not in str(exc.value)


def test_extract_listing_uses_tool_output(monkeypatch: pytest.MonkeyPatch) -> None:
    captured: dict = {}

    def fake_call(_client: object, text: str, _language: str = "en") -> dict:
        captured["text"] = text
        return {
            "address": "Sonnenallee 100, 12045 Berlin",
            "state_code": "BE",
            "living_space_sqm": 62,
            "purchase_price_eur": 299000,
            "hausgeld_monthly_eur": 270,
            "hausgeld_non_allocable_eur": 90,
            "broker_fee_percent": 3.57,
            "energy_class": "F",
            "listing_id": "151234567",
            "notes": ["Built in 1910 — check renovation history."],
        }

    monkeypatch.setattr(svc, "_get_anthropic_client", lambda: object())
    monkeypatch.setattr(svc, "_call_claude", fake_call)
    result = asyncio.run(svc.extract_listing(LISTING_TEXT))

    assert "Kaufpreis" in captured["text"]
    assert result.purchase_price_eur == 299000
    assert result.state_code == "BE"
    assert result.notes == ["Built in 1910 — check renovation history."]


def test_text_is_capped(monkeypatch: pytest.MonkeyPatch) -> None:
    seen: dict = {}
    monkeypatch.setattr(svc, "_get_anthropic_client", lambda: object())
    monkeypatch.setattr(
        svc,
        "_call_claude",
        lambda _c, text, _l="en": seen.setdefault("len", len(text)) and {},
    )
    asyncio.run(svc.extract_listing("Wohnung " * 10_000))
    assert seen["len"] <= svc.MAX_INPUT_CHARS


def test_pdf_without_text_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(svc, "extract_pdf_text", lambda _b: "   ")
    with pytest.raises(ValueError):
        asyncio.run(svc.extract_listing_from_pdf(b"%PDF-1.4"))


def test_call_claude_uses_auto_tool_choice_and_current_model() -> None:
    """Current models reject a forced tool_choice; the call must use auto."""
    from types import SimpleNamespace
    from unittest.mock import MagicMock

    block = SimpleNamespace(type="tool_use", input={"living_area_sqm": 62})
    client = MagicMock()
    client.messages.create.return_value = SimpleNamespace(content=[block])

    result = svc._call_claude.__wrapped__(client, "listing text")

    kwargs = client.messages.create.call_args.kwargs
    assert kwargs["tool_choice"] == {"type": "auto"}
    assert kwargs["model"] == svc.settings.LLM_MODEL
    assert kwargs["max_tokens"] >= 4096
    assert result == {"living_area_sqm": 62}
