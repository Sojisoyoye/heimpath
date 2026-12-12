"""AI-powered document type analysis service.

Uses the Anthropic Claude API to analyse German real estate documents by type,
producing structured JSON extractions for Grundbuchauszug, Teilungserklärung,
Mietvertrag, Wohnungsgrundriss, and WEG-Protokolle documents.
"""

from __future__ import annotations

import asyncio
import json
import logging
import re
from typing import TYPE_CHECKING

import pybreaker

from app.core.circuit_breakers import anthropic_breaker
from app.core.circuit_breakers import async_call as _breaker_async_call
from app.core.config import settings
from app.core.reliability import anthropic_retry
from app.services.ai_language import normalize_language, with_language

if TYPE_CHECKING:
    import anthropic

logger = logging.getLogger(__name__)

_client: anthropic.Anthropic | None = None

SUPPORTED_TYPES = {
    "grundbuchauszug",
    "teilungserklaerung",
    "mietvertrag",
    "wohnungsgrundriss",
    "weg_protokolle",
}

_SYSTEM_PROMPTS: dict[str, str] = {
    "grundbuchauszug": """You are a German land registry expert helping foreign buyers understand a Grundbuchauszug (land registry extract). Analyse the document and return a JSON object with:

- "property_description": A plain-English description of the property from the Bestandsverzeichnis.
- "abteilung1": { "owners": [ { "name": str, "share": str, "acquisition_date": str|null } ] }
- "abteilung2": { "encumbrances": [ { "type": str, "beneficiary": str, "description": str } ] }
- "abteilung3": { "charges": [ { "type": str, "creditor": str, "amount_eur": number|null } ] }
- "risk_flags": [ { "flag": str, "description": str, "risk_level": "low"|"medium"|"high" } ]
- "is_ai_generated": true

Return ONLY valid JSON. No markdown, no explanation outside the JSON.""",
    "teilungserklaerung": """You are a German WEG (Wohnungseigentumsgesetz) law expert helping foreign buyers understand a Teilungserklärung (declaration of division). Analyse the document and return a JSON object with:

- "unit_description": Plain-English description of the unit.
- "miteigentumsanteil": The fractional co-ownership share as a string (e.g. "150/1000").
- "sondereigentum": [ { "area": str, "description": str } ]
- "sondernutzungsrechte": [ { "description": str, "conditions": str } ]
- "gemeinschaftseigentum": [ str ]
- "weg_rules": [ { "rule": str, "impact": str } ]
- "risk_flags": [ { "flag": str, "description": str, "risk_level": "low"|"medium"|"high" } ]
- "is_ai_generated": true

Return ONLY valid JSON. No markdown, no explanation outside the JSON.""",
    "mietvertrag": """You are a German tenancy law expert helping foreign tenants understand a Mietvertrag (rental agreement). Analyse the document and return a JSON object with:

- "monthly_rent_eur": number|null
- "deposit_eur": number|null
- "notice_period_months": number|null
- "lease_start": str|null (ISO date)
- "lease_end": str|null (ISO date)
- "is_unlimited": bool
- "maintenance_obligations": [ { "party": "landlord"|"tenant", "obligation": str } ]
- "renewal_clauses": [ { "clause": str, "conditions": str } ]
- "special_agreements": [ str ]
- "risk_flags": [ { "flag": str, "description": str, "risk_level": "low"|"medium"|"high" } ]
- "is_ai_generated": true

Return ONLY valid JSON. No markdown, no explanation outside the JSON.""",
    "wohnungsgrundriss": """You are a German property expert helping foreign buyers understand a Wohnungsgrundriss (apartment floor plan). Extract room information and return a JSON object with:

- "rooms": [ { "name_de": str, "name_en": str, "area_sqm": number|null } ]
- "total_area_sqm": number|null
- "floor": str|null
- "features": [ str ]  (e.g. balcony, storage room, parking)
- "notes": [ str ]
- "is_ai_generated": true

Return ONLY valid JSON. No markdown, no explanation outside the JSON.""",
    "weg_protokolle": """You are a German WEG (Wohnungseigentumsgesetz) expert helping foreign property investors audit WEG meeting minutes (Protokolle). Identify hidden financial risks, structural concerns, and legal disputes. Return a JSON object with:

- "risk_flags": [ { "flag": str, "description": str, "risk_level": "low"|"medium"|"high", "source_quote_de": str|null, "source_quote_en": str|null } ]
  Include ALL occurrences of:
  * Sonderumlage votes (any amount, past or proposed) — always "high"
  * Ongoing or threatened legal proceedings (Rechtsstreit, Klage) — "high"
  * Structural work on Dach, Fassade, Aufzug, Fenster, Heizung — "medium"/"high" by cost
  * Votes restricting rental (Vermietungsverbot) or renovation rights — "medium"
  * Energy upgrade obligations (GEG, Sanierungspflicht) — "medium"/"high"

- "reserve_assessment": { "reserve_balance_eur": number|null, "assessment": "adequate"|"low"|"critical"|"unknown", "details": str }
  Extract Instandhaltungsrücklage balance. Flag "low" if below €10,000 per unit equivalent.

- "upcoming_costs": [ { "description": str, "estimated_eur": number|null, "timeline": str|null, "source_quote_de": str|null, "source_quote_en": str|null } ]

- "disputes": [ { "description": str, "status": str, "source_quote_de": str|null, "source_quote_en": str|null } ]

- "meeting_dates": [ str ]  ISO date strings of all meeting dates found.

- "low_confidence_warning": bool  true if text appears OCR-extracted from a scanned/handwritten document (garbled characters, very sparse pages, OCR artifacts like â€œ or Ã¤).

- "is_ai_generated": true

Return ONLY valid JSON. No markdown, no explanation outside the JSON.""",
}

_REQUIRED_KEYS: dict[str, set[str]] = {
    "grundbuchauszug": {
        "property_description",
        "abteilung1",
        "abteilung2",
        "abteilung3",
    },
    "teilungserklaerung": {
        "miteigentumsanteil",
        "sondereigentum",
        "gemeinschaftseigentum",
    },
    "mietvertrag": {"monthly_rent_eur", "is_unlimited", "risk_flags"},
    "wohnungsgrundriss": {"rooms"},
    "weg_protokolle": {"risk_flags", "reserve_assessment", "low_confidence_warning"},
}


def _get_anthropic_client() -> anthropic.Anthropic | None:
    """Get a lazily-initialised Anthropic client. Returns None if not configured."""
    global _client  # noqa: PLW0603
    if _client is not None:
        return _client
    if not settings.llm_enabled:
        return None
    import anthropic as anthropic_mod

    _client = anthropic_mod.Anthropic(api_key=settings.LLM_API_KEY)
    return _client


def _build_document_text(pages: list[dict]) -> str:
    """Join page texts with page markers for the AI to reference."""
    parts = []
    for page in pages:
        text = page.get("original_text", "").strip()
        if text:
            parts.append(f"--- PAGE {page['page_number']} ---\n{text}")
    return "\n\n".join(parts)


@anthropic_retry
def _call_claude(
    client: anthropic.Anthropic, document_type: str, text: str, language: str = "en"
) -> str:
    """Make a synchronous API call to Claude for document type analysis."""
    message = client.messages.create(
        model=settings.LLM_MODEL,
        max_tokens=settings.LLM_MAX_TOKENS,
        system=with_language(_SYSTEM_PROMPTS[document_type], language),
        messages=[
            {
                "role": "user",
                "content": f"Analyse this German document:\n\n{text}",
            }
        ],
    )
    if not message.content:
        raise ValueError("Empty response from Anthropic API")
    return message.content[0].text


def _parse_response(text: str, required_keys: set[str]) -> dict | None:
    """Parse Claude's JSON response, handling optional markdown code fences."""
    cleaned = re.sub(r"^```(?:json)?\s*\n?", "", text.strip())
    cleaned = re.sub(r"\n?```\s*$", "", cleaned)

    try:
        data = json.loads(cleaned)
    except json.JSONDecodeError:
        # Never log the model output: it quotes the user's contract (PII).
        logger.warning(
            "Failed to parse document type analysis JSON (response length %d)",
            len(text),
        )
        return None

    if not required_keys.issubset(data.keys()):
        missing = required_keys - data.keys()
        logger.error("Document type analysis missing keys: %s", missing)
        return None

    data["is_ai_generated"] = True
    return data


class DocumentTypeAnalysisUnavailableError(Exception):
    """No usable AI analysis: not configured, no text, failed or unreadable."""


async def request_document_type_analysis(
    pages: list[dict], document_type: str, language: str = "en"
) -> dict:
    """Like analyze_document_type, but raise instead of returning None.

    Raises:
        DocumentTypeAnalysisUnavailableError: Unsupported type, missing API
            key, empty text, provider error or unreadable answer.
    """
    if document_type not in SUPPORTED_TYPES:
        raise DocumentTypeAnalysisUnavailableError("Unsupported type")

    client = _get_anthropic_client()
    if client is None:
        logger.info(
            "Anthropic not configured — skipping document type analysis for %s",
            document_type,
        )
        raise DocumentTypeAnalysisUnavailableError("LLM not configured")

    text = _build_document_text(pages)
    if not text.strip():
        logger.warning("No text extracted from %s — skipping analysis", document_type)
        raise DocumentTypeAnalysisUnavailableError("No text")

    try:
        raw = await _breaker_async_call(
            anthropic_breaker,
            asyncio.to_thread,
            _call_claude,
            client,
            document_type,
            text,
            normalize_language(language),
        )
        data = _parse_response(raw, _REQUIRED_KEYS[document_type])
    except pybreaker.CircuitBreakerError as exc:
        logger.warning(
            "Anthropic circuit breaker open — skipping document type analysis for %s",
            document_type,
        )
        raise DocumentTypeAnalysisUnavailableError("Circuit open") from exc
    except Exception as exc:
        logger.exception("Document type analysis failed for %s", document_type)
        raise DocumentTypeAnalysisUnavailableError("Provider call failed") from exc
    if data is None:
        raise DocumentTypeAnalysisUnavailableError("Unreadable answer")
    return data


async def analyze_document_type(
    pages: list[dict], document_type: str, language: str = "en"
) -> dict | None:
    """Analyse a document using Claude AI based on its type.

    Args:
        pages: List of page dicts with 'page_number' and 'original_text'.
        document_type: The document type string (must be in SUPPORTED_TYPES).
        language: Language of the descriptive text ("en" or "de"); names,
            amounts, dates and quotes from the document are kept as found.

    Returns:
        Analysis dict, or None if analysis is unavailable (unsupported type,
        missing API key, empty text, or error).
    """
    try:
        return await request_document_type_analysis(pages, document_type, language)
    except DocumentTypeAnalysisUnavailableError:
        return None
