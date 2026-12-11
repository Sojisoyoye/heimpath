"""Listing import: extract evaluation inputs from listing text or an exposé PDF.

The user brings the content (pasted listing text or an uploaded exposé PDF);
HeimPath never fetches listing pages itself — portals such as ImmoScout24
forbid automated extraction. Claude reads the text and returns structured
fields via a forced tool call. Nothing is stored: text and file are processed
in memory and discarded.
"""

from __future__ import annotations

import asyncio
import logging
import re
import tempfile
from typing import TYPE_CHECKING, Any

import pybreaker

from app.core.circuit_breakers import anthropic_breaker
from app.core.circuit_breakers import async_call as _breaker_async_call
from app.core.config import settings
from app.core.reliability import anthropic_retry
from app.schemas.listing_import import ListingExtraction
from app.services.ai_language import normalize_language, with_language
from app.services.market_data import GERMAN_STATES

if TYPE_CHECKING:
    import anthropic

logger = logging.getLogger(__name__)

MAX_INPUT_CHARS = 30_000
UNAVAILABLE_MESSAGE = (
    "Automatic import isn't available right now. "
    "You can still fill in the form by hand."
)
MIN_INPUT_CHARS = 40

_client: anthropic.Anthropic | None = None


class ListingImportUnavailableError(RuntimeError):
    """AI extraction is not configured or temporarily unavailable."""


_SYSTEM_PROMPT = """You extract facts from German real-estate listings \
(ImmoScout24, Immowelt, Kleinanzeigen, agent exposés) for a buyer's \
investment calculator. Rules:
- Only report values that are stated in the text. Never guess or estimate. \
Leave a field out if it is not stated.
- Money in euros as plain numbers (e.g. "299.000 €" -> 299000).
- Hausgeld: total monthly owners' fee. If the text splits it into \
umlagefähig (allocable) and nicht umlagefähig (non-allocable), report both.
- Käuferprovision / Maklerprovision for the buyer as a percentage including VAT.
- Kaltmiete / Ist-Miete only if the flat is rented or a rent is stated.
- state_code: two-letter German state code derived from the city or postcode \
(BE Berlin, BY Bayern, HH Hamburg, HE Hessen, NW Nordrhein-Westfalen, \
BW Baden-Württemberg, SN Sachsen, ...).
- notes: up to 6 short facts a buyer should check (Erbbaurecht, \
planned or past Sonderumlage, Denkmalschutz, energy class, rented with \
tenant, needs renovation, Nießbrauch/Wohnrecht). Plain sentences."""

_TOOL = {
    "name": "record_listing",
    "description": "Record the facts extracted from the listing.",
    "input_schema": {
        "type": "object",
        "properties": {
            "address": {
                "type": "string",
                "description": "Street and number if stated, plus postcode and city",
            },
            "postcode": {"type": "string"},
            "city": {"type": "string"},
            "state_code": {
                "type": "string",
                "description": "Two-letter German state code",
            },
            "living_space_sqm": {"type": "number"},
            "rooms": {"type": "number"},
            "purchase_price_eur": {"type": "number"},
            "cold_rent_monthly_eur": {"type": "number"},
            "hausgeld_monthly_eur": {"type": "number"},
            "hausgeld_allocable_eur": {"type": "number"},
            "hausgeld_non_allocable_eur": {"type": "number"},
            "reserves_monthly_eur": {
                "type": "number",
                "description": "Monthly contribution to Erhaltungsrücklage if stated",
            },
            "broker_fee_percent": {"type": "number"},
            "year_built": {"type": "integer"},
            "energy_class": {
                "type": "string",
                "description": "Energy efficiency class A+ to H",
            },
            "is_leasehold": {"type": "boolean", "description": "True if Erbbaurecht"},
            "is_rented": {"type": "boolean"},
            "listing_id": {
                "type": "string",
                "description": "Portal listing / Objekt-ID",
            },
            "agent_name": {"type": "string"},
            "notes": {"type": "array", "items": {"type": "string"}, "maxItems": 6},
        },
    },
}


def _get_anthropic_client() -> anthropic.Anthropic | None:
    """Lazily initialise the Anthropic client; None when not configured."""
    global _client  # noqa: PLW0603
    if _client is not None:
        return _client
    if not settings.llm_enabled:
        return None
    import anthropic as anthropic_mod

    _client = anthropic_mod.Anthropic(api_key=settings.LLM_API_KEY)
    return _client


def _clean_text(text: str) -> str:
    """Collapse whitespace and cap length so prompts stay bounded."""
    collapsed = re.sub(r"[ \t]+", " ", text)
    collapsed = re.sub(r"\n{3,}", "\n\n", collapsed).strip()
    return collapsed[:MAX_INPUT_CHARS]


def extract_pdf_text(file_bytes: bytes) -> str:
    """Extract text from PDF bytes with pdfplumber (blocking)."""
    import pdfplumber

    parts: list[str] = []
    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=True) as tmp:
        tmp.write(file_bytes)
        tmp.flush()
        with pdfplumber.open(tmp.name) as pdf:
            for page in pdf.pages[:20]:
                parts.append(page.extract_text() or "")
    return "\n\n".join(parts)


@anthropic_retry
def _call_claude(
    client: anthropic.Anthropic, text: str, language: str = "en"
) -> dict[str, Any]:
    """Ask Claude for the structured listing facts via the record_listing tool.

    Current models reject a forced tool_choice, so the tool is offered with
    "auto" and the prompt tells the model to always answer through it.
    """
    message = client.messages.create(
        model=settings.LLM_MODEL,
        # Room for the model's thinking plus the tool call; extraction is
        # simple, so low effort keeps it fast and cheap.
        max_tokens=8000,
        output_config={"effort": "low"},
        system=with_language(_SYSTEM_PROMPT, language),
        tools=[_TOOL],
        tool_choice={"type": "auto"},
        messages=[
            {
                "role": "user",
                "content": (
                    "Call record_listing once with the facts from this listing."
                    f"\n\nListing text:\n\n{text}"
                ),
            }
        ],
    )
    for block in message.content:
        if getattr(block, "type", None) == "tool_use":
            return dict(block.input)
    raise ValueError("No tool_use block in Anthropic response")


def normalise_extraction(
    raw: dict[str, Any], language: str = "en"
) -> ListingExtraction:
    """Validate and sanity-check Claude's output into a ListingExtraction."""
    data = {k: v for k, v in raw.items() if v not in (None, "", [])}
    data["language"] = normalize_language(language)

    code = str(data.get("state_code", "")).upper()
    data["state_code"] = code if code in GERMAN_STATES else None

    # Drop implausible numbers rather than propagate obvious mistakes
    bounds = {
        "living_space_sqm": (5, 2_000),
        "purchase_price_eur": (10_000, 50_000_000),
        "cold_rent_monthly_eur": (50, 50_000),
        "hausgeld_monthly_eur": (0, 10_000),
        "hausgeld_allocable_eur": (0, 10_000),
        "hausgeld_non_allocable_eur": (0, 10_000),
        "reserves_monthly_eur": (0, 5_000),
        "broker_fee_percent": (0, 10),
        "year_built": (1500, 2100),
        "rooms": (0.5, 50),
    }
    for key, (low, high) in bounds.items():
        value = data.get(key)
        if isinstance(value, (int, float)) and not low <= value <= high:
            data.pop(key)

    return ListingExtraction.model_validate(data)


async def extract_listing(text: str, language: str = "en") -> ListingExtraction:
    """Extract evaluation fields from listing text.

    Numbers are language-neutral; the free-text ``notes`` are written in
    ``language`` ("en" or "de"), which the result reports back.

    Raises:
        ValueError: if the text is too short to be a listing.
        ListingImportUnavailableError: if AI extraction is unavailable.
    """
    cleaned = _clean_text(text)
    if len(cleaned) < MIN_INPUT_CHARS:
        raise ValueError("Paste the full listing text (it looks too short).")

    client = _get_anthropic_client()
    if client is None:
        logger.warning("Listing import requested but ANTHROPIC_API_KEY is not set")
        raise ListingImportUnavailableError(UNAVAILABLE_MESSAGE)

    try:
        raw = await _breaker_async_call(
            anthropic_breaker,
            asyncio.to_thread,
            _call_claude,
            client,
            cleaned,
            normalize_language(language),
        )
    except pybreaker.CircuitBreakerError as exc:
        raise ListingImportUnavailableError(UNAVAILABLE_MESSAGE) from exc
    except Exception as exc:
        logger.exception("Listing extraction failed")
        raise ListingImportUnavailableError(
            "We couldn't read this listing right now. Please try again."
        ) from exc

    return normalise_extraction(raw, language)


async def extract_listing_from_pdf(
    file_bytes: bytes, language: str = "en"
) -> ListingExtraction:
    """Extract evaluation fields from an exposé PDF."""
    text = await asyncio.to_thread(extract_pdf_text, file_bytes)
    if len(text.strip()) < MIN_INPUT_CHARS:
        raise ValueError(
            "No readable text found in this PDF. If it is a scan, paste the "
            "listing text instead."
        )
    return await extract_listing(text, language)
