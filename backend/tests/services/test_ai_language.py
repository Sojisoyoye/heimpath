"""AI outputs in the user's language (task #323).

Every Claude call is mocked: these tests only look at the system prompt each
service sends and at the language it reports back. No real API calls.
"""

import asyncio
import json
import uuid
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.services import (
    clause_analyzer_service,
    clause_risk_analyzer_service,
    document_type_analyzer_service,
    listing_import_service,
)
from app.services.ai_language import (
    language_instruction,
    normalize_language,
    with_language,
)
from app.services.contract_service import build_analysis_label

GERMAN_MARKER = "write every user-facing text value in German"
ENGLISH_MARKER = "write every user-facing text value in English"

_PAGES = [{"page_number": 1, "original_text": "Der Kaufpreis beträgt EUR 350.000."}]
_CLAUSES = [
    {
        "clause_type": "purchase_price",
        "original_text": "Der Kaufpreis beträgt EUR 350.000.",
        "translated_text": "The purchase price is EUR 350,000.",
        "page_number": 1,
        "risk_level": "medium",
    }
]
_KAUFVERTRAG = {
    "summary": "Ein üblicher Kaufvertrag.",
    "analyzed_clauses": [],
    "notary_checklist": [],
    "overall_risk_assessment": "low",
    "overall_risk_explanation": "Keine Auffälligkeiten.",
}
_RISKS = [{"risk_level": "low", "risk_reason": "Üblich.", "confidence_score": 90}]
_GRUNDBUCH = {
    "property_description": "Wohnung",
    "abteilung1": {},
    "abteilung2": {},
    "abteilung3": {},
}


def _text_client(payload: object) -> MagicMock:
    """A fake Anthropic client whose answer is one text block."""
    client = MagicMock()
    client.messages.create.return_value = MagicMock(
        content=[MagicMock(text=json.dumps(payload))]
    )
    return client


def _tool_client(tool_input: dict) -> MagicMock:
    """A fake Anthropic client whose answer is one record_listing tool call."""
    block = MagicMock(type="tool_use", input=tool_input)
    client = MagicMock()
    client.messages.create.return_value = MagicMock(content=[block])
    return client


def _system_prompt(client: MagicMock) -> str:
    return str(client.messages.create.call_args.kwargs["system"])


def _run_kaufvertrag(client: MagicMock, language: str | None) -> object:
    args = () if language is None else (language,)
    with patch.object(
        clause_analyzer_service, "_get_anthropic_client", return_value=client
    ):
        return asyncio.run(
            clause_analyzer_service.request_kaufvertrag_analysis(_PAGES, *args)
        )


def _run_clause_risks(client: MagicMock, language: str | None) -> object:
    args = () if language is None else (language,)
    with patch.object(
        clause_risk_analyzer_service, "_get_anthropic_client", return_value=client
    ):
        return asyncio.run(
            clause_risk_analyzer_service.analyze_clause_risks(_CLAUSES, *args)
        )


def _run_document_type(client: MagicMock, language: str | None) -> object:
    args = () if language is None else (language,)
    with patch.object(
        document_type_analyzer_service, "_get_anthropic_client", return_value=client
    ):
        return asyncio.run(
            document_type_analyzer_service.analyze_document_type(
                _PAGES, "grundbuchauszug", *args
            )
        )


_SERVICES = [
    pytest.param(_run_kaufvertrag, _KAUFVERTRAG, id="kaufvertrag"),
    pytest.param(_run_clause_risks, _RISKS, id="clause-risks"),
    pytest.param(_run_document_type, _GRUNDBUCH, id="document-type"),
]


# --- helper ----------------------------------------------------------------


@pytest.mark.parametrize(
    ("value", "expected"),
    [("de", "de"), ("de-DE", "de"), ("en", "en"), ("fr", "en"), (None, "en")],
)
def test_normalize_language(value: object, expected: str) -> None:
    assert normalize_language(value) == expected


def test_german_instruction_is_formal_and_keeps_keys_neutral() -> None:
    instruction = language_instruction("de")
    assert GERMAN_MARKER in instruction
    assert '"Sie"' in instruction
    assert "enum values" in instruction


def test_with_language_appends_after_the_prompt() -> None:
    prompt = with_language("BASE PROMPT", "de")
    assert prompt.startswith("BASE PROMPT\n\n")
    assert prompt.endswith(language_instruction("de"))


# --- each analysis service ---------------------------------------------------


@pytest.mark.parametrize(("run", "payload"), _SERVICES)
def test_german_request_puts_german_instruction_in_system_prompt(
    run, payload: object
) -> None:
    client = _text_client(payload)
    assert run(client, "de")
    system = _system_prompt(client)
    assert GERMAN_MARKER in system
    assert ENGLISH_MARKER not in system


@pytest.mark.parametrize(("run", "payload"), _SERVICES)
def test_default_stays_english(run, payload: object) -> None:
    client = _text_client(payload)
    assert run(client, None)
    system = _system_prompt(client)
    assert ENGLISH_MARKER in system
    assert GERMAN_MARKER not in system


@pytest.mark.parametrize(("run", "payload"), _SERVICES)
def test_unknown_language_falls_back_to_english(run, payload: object) -> None:
    client = _text_client(payload)
    assert run(client, "fr")
    assert ENGLISH_MARKER in _system_prompt(client)


def test_kaufvertrag_keys_are_unchanged_for_german() -> None:
    result = _run_kaufvertrag(_text_client(_KAUFVERTRAG), "de")
    assert isinstance(result, dict)
    assert result["summary"] == "Ein üblicher Kaufvertrag."
    assert result["overall_risk_assessment"] == "low"


# --- listing import ----------------------------------------------------------

_LISTING = "Schöne 2-Zimmer-Wohnung in Berlin, 62 m², Kaufpreis 299.000 €. " * 2


def _run_listing(client: MagicMock, *args: str):
    with patch.object(
        listing_import_service, "_get_anthropic_client", return_value=client
    ):
        return asyncio.run(listing_import_service.extract_listing(_LISTING, *args))


def test_listing_notes_in_german_and_language_reported() -> None:
    client = _tool_client({"purchase_price_eur": 299000, "notes": ["Erbbaurecht"]})
    result = _run_listing(client, "de")
    assert GERMAN_MARKER in _system_prompt(client)
    assert result.language == "de"
    assert result.purchase_price_eur == 299000
    assert result.notes == ["Erbbaurecht"]


def test_listing_defaults_to_english() -> None:
    client = _tool_client({"purchase_price_eur": 299000})
    result = _run_listing(client)
    assert ENGLISH_MARKER in _system_prompt(client)
    assert result.language == "en"


def test_listing_model_cannot_override_language() -> None:
    client = _tool_client({"purchase_price_eur": 299000, "language": "fr"})
    assert _run_listing(client, "de").language == "de"


# --- generated label ---------------------------------------------------------


def test_analysis_label_follows_language() -> None:
    assert build_analysis_label(language="en").startswith("Kaufvertrag analysis – ")
    assert build_analysis_label(language="de").startswith("Kaufvertragsanalyse – ")
    assert build_analysis_label().startswith("Kaufvertrag analysis – ")


# --- document processing -----------------------------------------------------


@pytest.mark.parametrize(("language", "expected"), [(None, "en"), ("de", "de")])
def test_document_processing_passes_and_stores_language(
    language: str | None, expected: str
) -> None:
    """The AI analyses get the language; the page translation stays de -> en."""
    from app.services import document_service
    from tests.services.test_document_service import (
        _make_batch_result_mock,
        _make_process_document_mocks,
        _make_sync_session_mock,
    )

    document_id = uuid.uuid4()
    session, session_factory = _make_process_document_mocks(document_id, uuid.uuid4())
    translator = AsyncMock()
    translator.batch_translate = AsyncMock(return_value=_make_batch_result_mock([0.95]))
    risks = AsyncMock(return_value=[])
    pages = [{"page_number": 1, "original_text": "Text", "translated_text": ""}]
    extra = {} if language is None else {"language": language}
    svc = "app.services.document_service"
    with (
        patch(f"{svc}._extract_pages_sync", return_value=pages),
        patch(f"{svc}.get_translation_service", return_value=translator),
        patch(f"{svc}.analyze_clause_risks", new=risks),
        patch(f"{svc}.analyze_kaufvertrag", new=AsyncMock(return_value=None)),
        patch(f"{svc}.analyze_document_type", new=AsyncMock(return_value=None)),
        patch(f"{svc}.link_glossary_terms", new=AsyncMock(return_value=[])),
        patch("sqlmodel.Session", return_value=_make_sync_session_mock()),
        patch(f"{svc}.create_notification"),
    ):
        asyncio.run(
            document_service.process_document(document_id, session_factory, **extra)
        )

    assert risks.await_args.args[1] == expected
    saved = session.add.call_args[0][0]
    assert saved.language == expected
    assert saved.target_language == "en"
