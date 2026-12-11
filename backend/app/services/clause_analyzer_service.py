"""AI-powered Kaufvertrag clause analysis service.

Uses the Anthropic Claude API to analyze German purchase contracts
clause-by-clause, producing risk ratings, plain-English explanations,
and a notary checklist.
"""

from __future__ import annotations

import asyncio
import json
import logging
import re
from typing import TYPE_CHECKING, Any, cast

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

SYSTEM_PROMPT = """You are a German real estate legal expert helping foreign buyers understand a Kaufvertrag (purchase contract). Analyze the contract text and return a JSON object with:

1. **summary**: A 2-3 sentence plain-English overview of the contract.
2. **analyzed_clauses**: An array of clause objects for each major section found. Standard Kaufvertrag sections include (but are not limited to): Kaufgegenstand (Subject of Sale), Kaufpreis (Purchase Price), Zahlung (Payment Terms), Gewährleistung (Warranty/Liability), Übergabe (Handover), Grundbuch (Land Registry), Finanzierungsvollmacht (Financing Power of Attorney), Rücktrittsrecht (Right of Withdrawal), Auflassung (Conveyance), Erschließungskosten (Development Costs), Besondere Vereinbarungen (Special Agreements). Each clause object must have:
   - "section_name": German section title as found in the contract
   - "section_name_en": English translation of the section title
   - "original_text": The original German text (first 500 chars if longer)
   - "plain_english_explanation": Clear explanation for a non-lawyer
   - "risk_level": "high" (warranty exclusions, penalty clauses, tight deadlines, unusual obligations), "medium" (standard important clauses needing attention), or "low" (standard boilerplate)
   - "risk_reason": Why this risk level was assigned
   - "is_unusual": true if the clause contains non-standard or unusual terms
   - "unusual_terms": array of specific unusual terms found (empty array if none)
   - "page_number": page number where the clause appears (from PAGE markers), or null
3. **notary_checklist**: Array of questions to ask the notary, each with:
   - "question": The question in plain English
   - "related_clause": Which contract section it relates to
   - "priority": "essential" (must ask), "recommended" (should ask), or "optional" (nice to know)
4. **overall_risk_assessment**: "low", "medium", or "high"
5. **overall_risk_explanation**: 1-2 sentence explanation of the overall risk level.
6. **purchase_price_euros**: The purchase price as a plain number in euros (digits only, no currency symbols, no thousands separators). Extract this from the Kaufpreis section. Return null if not clearly stated.

Return ONLY valid JSON. No markdown, no explanation outside the JSON."""


def _get_anthropic_client() -> anthropic.Anthropic | None:
    """Get a lazily-initialized Anthropic client. Returns None if not configured."""
    global _client  # noqa: PLW0603
    if _client is not None:
        return _client
    if not settings.llm_enabled:
        return None
    import anthropic as anthropic_mod

    _client = anthropic_mod.Anthropic(api_key=settings.LLM_API_KEY)
    return _client


def _build_contract_text(pages: list[dict[str, Any]]) -> str:
    """Join page texts with page markers for the AI to reference."""
    parts = []
    for page in pages:
        text = page.get("original_text", "").strip()
        if text:
            parts.append(f"--- PAGE {page['page_number']} ---\n{text}")
    return "\n\n".join(parts)


@anthropic_retry
def _call_claude(
    client: anthropic.Anthropic, contract_text: str, language: str = "en"
) -> str:
    """Make a synchronous API call to Claude for contract analysis."""
    message = client.messages.create(
        model=settings.LLM_MODEL,
        max_tokens=settings.LLM_MAX_TOKENS,
        system=with_language(SYSTEM_PROMPT, language),
        messages=[
            {
                "role": "user",
                "content": f"Analyze this German Kaufvertrag:\n\n{contract_text}",
            }
        ],
    )
    if not message.content:
        raise ValueError("Empty response from Anthropic API")
    return message.content[0].text


def _parse_analysis_response(text: str) -> dict[str, Any] | None:
    """Parse Claude's JSON response, handling optional markdown code blocks."""
    # Strip markdown code fences if present
    cleaned = re.sub(r"^```(?:json)?\s*\n?", "", text.strip())
    cleaned = re.sub(r"\n?```\s*$", "", cleaned)

    try:
        data = json.loads(cleaned)
    except json.JSONDecodeError:
        # Never log the model output: it quotes the user's contract (PII).
        logger.warning(
            "Failed to parse clause analysis JSON (response length %d)", len(text)
        )
        return None

    # Validate required top-level keys
    required_keys = {
        "summary",
        "analyzed_clauses",
        "notary_checklist",
        "overall_risk_assessment",
        "overall_risk_explanation",
    }
    if not required_keys.issubset(data.keys()):
        missing = required_keys - data.keys()
        logger.error("Clause analysis missing keys: %s", missing)
        return None

    # Add AI attribution flag
    data["is_ai_generated"] = True
    return cast(dict[str, Any], data)


class ClauseAnalysisError(Exception):
    """Base class: the analysis could not produce a usable result."""


class ClauseAnalysisUnavailableError(ClauseAnalysisError):
    """The AI provider is not configured, its circuit is open, or the call failed.

    No usable answer came back from the provider.
    """


class ClauseAnalysisEmptyError(ClauseAnalysisError):
    """The provider answered, but the answer could not be parsed."""


class ClauseAnalysisNoTextError(ClauseAnalysisError):
    """There is no contract text to analyse; the provider was not called."""


async def request_kaufvertrag_analysis(
    pages: list[dict[str, Any]], language: str = "en"
) -> dict[str, Any]:
    """Analyze a Kaufvertrag using Claude AI, raising on failure.

    Args:
        pages: List of page dicts with 'page_number' and 'original_text'.
        language: Language of the user-facing text ("en" or "de").

    Returns:
        Analysis dict matching the KaufvertragAnalysis schema.

    Raises:
        ClauseAnalysisUnavailableError: Not configured, circuit open or provider error.
        ClauseAnalysisNoTextError: The pages hold no text.
        ClauseAnalysisEmptyError: The provider's answer could not be parsed.
    """
    client = _get_anthropic_client()
    if client is None:
        logger.warning("Anthropic not configured — Kaufvertrag analysis unavailable")
        raise ClauseAnalysisUnavailableError("LLM not configured")

    contract_text = _build_contract_text(pages)
    if not contract_text.strip():
        logger.warning("No text extracted from Kaufvertrag — skipping analysis")
        raise ClauseAnalysisNoTextError("No contract text")

    try:
        raw_response = await _breaker_async_call(
            anthropic_breaker,
            asyncio.to_thread,
            _call_claude,
            client,
            contract_text,
            normalize_language(language),
        )
    except pybreaker.CircuitBreakerError as exc:
        logger.warning("Anthropic circuit breaker open — Kaufvertrag analysis skipped")
        raise ClauseAnalysisUnavailableError("Circuit open") from exc
    except Exception as exc:
        logger.exception("Kaufvertrag AI analysis failed")
        raise ClauseAnalysisUnavailableError("Provider call failed") from exc

    data = _parse_analysis_response(raw_response)
    if data is None:
        raise ClauseAnalysisEmptyError("Unparseable analysis response")
    return data


async def analyze_kaufvertrag(
    pages: list[dict[str, Any]], document_type: str, language: str = "en"
) -> dict[str, Any] | None:
    """Analyze a Kaufvertrag using Claude AI.

    Args:
        pages: List of page dicts with 'page_number' and 'original_text'.
        document_type: The document type string.
        language: Language of the user-facing text ("en" or "de").

    Returns:
        Analysis dict matching KaufvertragAnalysis schema, or None if
        analysis is unavailable (wrong doc type, missing API key, or error).
    """
    if document_type != "kaufvertrag":
        return None
    try:
        return await request_kaufvertrag_analysis(pages, language)
    except ClauseAnalysisError:
        return None
