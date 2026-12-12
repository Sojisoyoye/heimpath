"""AI-powered clause risk annotation service.

Uses the Anthropic Claude API to enrich regex-detected clauses with
nuanced risk levels, plain-English explanations, and translation confidence
scores. Runs as a second AI pass after initial clause detection, covering
all document types.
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

# Maximum clauses to submit in a single AI call (cost/latency guard)
_MAX_CLAUSES = 20

# Fallback confidence score used when AI returns an out-of-range or missing value.
# Matches the "high" heuristic bucket in _estimate_confidence.
_DEFAULT_CONFIDENCE_SCORE = 92

# Archaic / jurisdiction-specific German patterns that lower translation confidence.
# Abs and Nr are intentionally case-sensitive: both are capitalised abbreviations
# in German legal text (Absatz, Nummer) and lowercase occurrences are not legal usage.
_ARCHAIC_PATTERNS = [
    re.compile(r"§\s*\d+", re.IGNORECASE),
    re.compile(r"\bAbs\b"),
    re.compile(r"\bNr\b"),
    re.compile(r"\bgemäß\b", re.IGNORECASE),
    re.compile(r"\bvorbehalten\b", re.IGNORECASE),
    re.compile(r"\bdergestalt\b", re.IGNORECASE),
    re.compile(r"\bhiermit\b", re.IGNORECASE),
    re.compile(r"\binsoweit\b", re.IGNORECASE),
    re.compile(r"\bvorbehaltlich\b", re.IGNORECASE),
    re.compile(r"\bdingliche\b", re.IGNORECASE),
    re.compile(r"\bReallast\b", re.IGNORECASE),
    re.compile(r"\bGrundschuld\b", re.IGNORECASE),
]

_SYSTEM_PROMPT = """You are a German real estate legal expert reviewing detected contract clauses.
For each clause, assess the risk to a property buyer, explain it in plain English, and score
translation confidence.

Return a JSON array with exactly one object per clause, in the same order as the input:
[{
  "risk_level": "high"|"medium"|"low",
  "risk_reason": "1-2 sentence plain English explanation",
  "confidence_level": "high"|"medium"|"low",
  "confidence_score": 0-100
}]

Risk level guidelines:
- "high": Unusual penalty clauses (Vertragsstrafe), non-standard upfront payments, rights-of-first-refusal for third parties, maintenance liability shifted to buyer, clauses deviating from BGB defaults, Sonderumlage or WEG capital reserve deficits, full warranty exclusions
- "medium": Financial obligations, tight deadlines, special conditions requiring buyer attention
- "low": Standard boilerplate typical in German real estate contracts

Confidence level guidelines (how accurately the English translation captures the German meaning):
- "high" (85-100): Clear standard German legal language; translation is unambiguous
- "medium" (60-84): Some technical jargon or compound terms that may lose nuance in translation
- "low" (0-59): Archaic German, highly jurisdiction-specific terms (§ BGB references), complex compound sentences, or mixed-language content — professional review strongly recommended

Be concise — risk_reason must be 1-2 sentences. Return ONLY a valid JSON array, no markdown."""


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


def _estimate_confidence(clause: dict) -> tuple[str, int]:
    """Rule-based confidence estimation used when the AI call is unavailable.

    Counts archaic/technical German patterns and sentence length as proxies
    for translation difficulty. Scores are coarse three-bucket values (92/72/50)
    rather than a continuous scale — precision is not warranted given the
    heuristic nature of the estimation.

    Returns:
        Tuple of (confidence_level, confidence_score).
    """
    text = clause.get("original_text", "")
    archaic_count = sum(1 for p in _ARCHAIC_PATTERNS if p.search(text))
    word_count = len(text.split())

    if archaic_count >= 2 or word_count > 50:
        return "low", 50
    if archaic_count == 1 or word_count > 25:
        return "medium", 72
    return "high", _DEFAULT_CONFIDENCE_SCORE


def _build_clauses_text(clauses: list[dict]) -> str:
    """Format clauses as a numbered list for the AI prompt."""
    parts = []
    for i, clause in enumerate(clauses, start=1):
        german = clause.get("original_text", "").strip()
        english = clause.get("translated_text", "").strip()
        clause_type = clause.get("clause_type", "unknown")
        page = clause.get("page_number", "?")
        entry = f"CLAUSE {i} (type: {clause_type}, page: {page})\nGerman: {german}"
        if english:
            entry += f"\nEnglish: {english}"
        parts.append(entry)
    return "\n\n".join(parts)


@anthropic_retry
def _call_claude(
    client: anthropic.Anthropic, clauses_text: str, language: str = "en"
) -> str:
    """Make a synchronous API call to Claude for clause risk annotation."""
    message = client.messages.create(
        model=settings.LLM_MODEL,
        max_tokens=settings.LLM_MAX_TOKENS,
        system=with_language(_SYSTEM_PROMPT, language),
        messages=[
            {
                "role": "user",
                "content": f"Assess the risk of these detected contract clauses:\n\n{clauses_text}",
            }
        ],
    )
    if not message.content:
        raise ValueError("Empty response from Anthropic API")
    return message.content[0].text


def _parse_risk_response(text: str, expected_count: int) -> list[dict] | None:
    """Parse Claude's JSON array response, handling optional markdown fences."""
    cleaned = re.sub(r"^```(?:json)?\s*\n?", "", text.strip())
    cleaned = re.sub(r"\n?```\s*$", "", cleaned)

    try:
        data = json.loads(cleaned)
    except json.JSONDecodeError:
        # Never log the model output: it quotes the user's contract (PII).
        logger.warning(
            "Failed to parse clause risk JSON (response length %d)", len(text)
        )
        return None

    if not isinstance(data, list):
        logger.warning("Clause risk response is not a list")
        return None

    if len(data) != expected_count:
        logger.warning(
            "Clause risk response has %d items, expected %d",
            len(data),
            expected_count,
        )

    valid_levels = {"high", "medium", "low"}
    for item in data:
        if not isinstance(item, dict):
            return None
        if item.get("risk_level") not in valid_levels:
            item["risk_level"] = "medium"
        if not isinstance(item.get("risk_reason"), str):
            item["risk_reason"] = ""
        if item.get("confidence_level") not in valid_levels:
            item["confidence_level"] = "high"
        raw_score = item.get("confidence_score")
        if not isinstance(raw_score, int) or not (0 <= raw_score <= 100):
            item["confidence_score"] = _DEFAULT_CONFIDENCE_SCORE

    return data


class ClauseRiskUnavailableError(Exception):
    """No usable AI risk annotation: not configured, failed or unreadable."""


async def _request_annotations(batch: list[dict], language: str) -> list[dict]:
    """The AI annotations for ``batch``; raises ClauseRiskUnavailableError."""
    client = _get_anthropic_client()
    if client is None:
        logger.info("Anthropic not configured — using heuristic clause confidence")
        raise ClauseRiskUnavailableError("LLM not configured")

    try:
        raw = await _breaker_async_call(
            anthropic_breaker,
            asyncio.to_thread,
            _call_claude,
            client,
            _build_clauses_text(batch),
            normalize_language(language),
        )
        annotations = _parse_risk_response(raw, len(batch))
    except pybreaker.CircuitBreakerError as exc:
        logger.warning("Anthropic circuit breaker open — using heuristic clause risks")
        raise ClauseRiskUnavailableError("Circuit open") from exc
    except Exception as exc:
        logger.exception("Clause risk AI analysis failed")
        raise ClauseRiskUnavailableError("Provider call failed") from exc

    if annotations is None:
        raise ClauseRiskUnavailableError("Unreadable answer")
    return annotations


def _enrich(
    batch: list[dict], remainder: list[dict], annotations: list[dict]
) -> list[dict]:
    """Merge the AI annotations into the clauses, heuristics for the rest."""
    enriched: list[dict] = []
    for i, clause in enumerate(batch):
        conf_level, conf_score = _estimate_confidence(clause)
        if i < len(annotations):
            annotation = annotations[i]
            enriched.append(
                {
                    **clause,
                    "risk_level": annotation.get("risk_level", clause["risk_level"]),
                    "risk_reason": annotation.get("risk_reason", ""),
                    "confidence_level": annotation.get("confidence_level", conf_level),
                    "confidence_score": annotation.get("confidence_score", conf_score),
                }
            )
        else:
            enriched.append(
                {
                    **clause,
                    "risk_reason": "",
                    "confidence_level": conf_level,
                    "confidence_score": conf_score,
                }
            )

    # Remainder clauses were not submitted to the AI; preserve any pre-existing
    # risk_reason and apply heuristic confidence estimation.
    for clause in remainder:
        conf_level, conf_score = _estimate_confidence(clause)
        enriched.append(
            {
                **clause,
                "risk_reason": clause.get("risk_reason", ""),
                "confidence_level": conf_level,
                "confidence_score": conf_score,
            }
        )

    return enriched


async def request_clause_risks(clauses: list[dict], language: str = "en") -> list[dict]:
    """Like analyze_clause_risks, but raise instead of falling back.

    Used when a stored result is replaced: a failed call must not overwrite
    an AI annotation with heuristics.

    Raises:
        ClauseRiskUnavailableError: The AI is not configured, failed, or its
            answer was unreadable.
    """
    if not clauses:
        return clauses
    batch = clauses[:_MAX_CLAUSES]
    annotations = await _request_annotations(batch, language)
    return _enrich(batch, clauses[_MAX_CLAUSES:], annotations)


async def analyze_clause_risks(clauses: list[dict], language: str = "en") -> list[dict]:
    """Enrich detected clauses with AI-powered risk levels, explanations, and confidence.

    Takes the regex-detected clause list and returns a copy where each item
    has an updated ``risk_level``, a new ``risk_reason`` field, and
    ``confidence_level`` / ``confidence_score`` fields indicating how
    accurately the English translation captures the original German meaning.

    Falls back gracefully to rule-based confidence heuristics if the AI call
    is unavailable or fails.

    Args:
        clauses: List of clause dicts (from regex detection). Each must have
            at minimum ``clause_type``, ``original_text``, ``page_number``,
            and ``risk_level`` keys.
        language: Language of ``risk_reason`` ("en" or "de"); the scores and
            levels are language-neutral.

    Returns:
        Enhanced clause list. Original list returned with heuristic confidence
        on error.
    """
    try:
        return await request_clause_risks(clauses, language)
    except ClauseRiskUnavailableError:
        return _add_defaults(clauses)


def _add_defaults(clauses: list[dict]) -> list[dict]:
    """Return clauses with risk_reason defaulted and confidence estimated via heuristics."""
    result = []
    for c in clauses:
        conf_level, conf_score = _estimate_confidence(c)
        result.append(
            {
                **c,
                "risk_reason": c.get("risk_reason", ""),
                "confidence_level": c.get("confidence_level", conf_level),
                "confidence_score": c.get("confidence_score", conf_score),
            }
        )
    return result
