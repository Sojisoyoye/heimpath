"""Contract analysis service.

Orchestrates PDF text extraction and AI-powered clause-by-clause analysis
of German Kaufverträge (purchase contracts).
"""

import logging
import secrets
import tempfile
import uuid
from collections.abc import Awaitable, Callable
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session

from app.models.contract import ContractAnalysis
from app.services.ai_language import normalize_language
from app.services.clause_analyzer_service import (
    ClauseAnalysisEmptyError,
    ClauseAnalysisNoTextError,
    ClauseAnalysisUnavailableError,
    request_kaufvertrag_analysis,
    request_kaufvertrag_rewrite,
)
from app.services.share_link_service import SHARE_ID_BYTES

logger = logging.getLogger(__name__)

# Number of clauses visible to free-tier users
FREE_TIER_CLAUSE_LIMIT = 3


class ContractAnalysisNotFoundError(Exception):
    """Raised when a contract analysis is not found."""


class ContractAnalysisFailedError(Exception):
    """Base: the analysis produced nothing usable, so nothing was saved."""


class ContractAnalysisUnavailableError(ContractAnalysisFailedError):
    """The AI service is not configured or did not answer."""


class ContractAnalysisEmptyError(ContractAnalysisFailedError):
    """The AI answered, but with no clauses (or an unreadable answer)."""


class ContractTextNotFoundError(ContractAnalysisFailedError):
    """No text could be read from the contract, so it was not sent for analysis."""


async def _ask_analyzer(
    request: Callable[[Any, str], Awaitable[dict[str, Any]]],
    payload: Any,
    language: str,
) -> dict[str, Any]:
    """Run one analyzer call, mapping its errors to ContractAnalysisFailedError."""
    try:
        return await request(payload, language)
    except ClauseAnalysisUnavailableError as exc:
        raise ContractAnalysisUnavailableError(str(exc)) from exc
    except ClauseAnalysisNoTextError as exc:
        raise ContractTextNotFoundError(str(exc)) from exc
    except ClauseAnalysisEmptyError as exc:
        raise ContractAnalysisEmptyError(str(exc)) from exc


async def _run_analysis(
    pages: list[dict[str, Any]], language: str = "en"
) -> dict[str, Any]:
    """Run the AI analysis and insist on at least one clause.

    Raises a ContractAnalysisFailedError subclass instead of returning an
    empty result, so callers never persist an analysis with no clauses.
    """
    analysis_data = await _ask_analyzer(request_kaufvertrag_analysis, pages, language)

    if not analysis_data.get("analyzed_clauses"):
        logger.warning("Contract analysis returned no clauses — nothing saved")
        raise ContractAnalysisEmptyError("No clauses in analysis")
    return analysis_data


def _populate_record_from_analysis(
    record: ContractAnalysis,
    analysis_data: dict[str, Any],
) -> None:
    """Hydrate a ContractAnalysis record from the AI analysis dict in-place."""
    record.summary = analysis_data.get("summary")
    record.analyzed_clauses = analysis_data.get("analyzed_clauses", [])
    record.notary_checklist = analysis_data.get("notary_checklist", [])
    record.overall_risk_assessment = analysis_data.get("overall_risk_assessment")
    record.overall_risk_explanation = analysis_data.get("overall_risk_explanation")
    raw_price = analysis_data.get("purchase_price_euros")
    record.purchase_price = (
        float(raw_price) if isinstance(raw_price, (int, float)) else None
    )


def _extract_pages_from_bytes(file_bytes: bytes) -> list[dict[str, Any]]:
    """Extract text from PDF bytes using pdfplumber (blocking — run in thread)."""
    import pdfplumber

    pages = []
    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=True) as tmp:
        tmp.write(file_bytes)
        tmp.flush()
        with pdfplumber.open(tmp.name) as pdf:
            for i, page in enumerate(pdf.pages, start=1):
                text = page.extract_text() or ""
                pages.append(
                    {
                        "page_number": i,
                        "original_text": text,
                        "translated_text": "",
                    }
                )
    return pages


ANALYSIS_LABEL_PREFIX = "Kaufvertrag analysis"
_ANALYSIS_LABEL_PREFIXES = {"en": ANALYSIS_LABEL_PREFIX, "de": "Kaufvertragsanalyse"}


def build_analysis_label(
    created_at: datetime | None = None, language: str = "en"
) -> str:
    """Generic, PII-free label stored instead of the uploaded filename (GDPR).

    Written in the analysis language, like the rest of the result.
    """
    day = (created_at or datetime.now(timezone.utc)).date().isoformat()
    prefix = _ANALYSIS_LABEL_PREFIXES[normalize_language(language)]
    return f"{prefix} – {day}"


def _new_record(user_id: uuid.UUID, language: str) -> ContractAnalysis:
    """An unsaved analysis row carrying its language and generic label."""
    return ContractAnalysis(
        user_id=user_id,
        filename=build_analysis_label(language=language),
        language=language,
    )


async def analyze_contract_text(
    session: Session,
    user_id: uuid.UUID,
    text: str,
    language: str = "en",
) -> ContractAnalysis:
    """Analyze pasted contract text without a PDF upload.

    Wraps the raw text into the single-page format expected by
    the AI analysis and stores the result in the database. A generic
    label is stored instead of a filename (GDPR). The explanations are
    written in ``language`` ("en" or "de"), which is saved with the result.

    Raises:
        ContractAnalysisFailedError: The analysis produced no clauses; nothing
            is saved.
    """
    language = normalize_language(language)
    pages = [{"page_number": 1, "original_text": text, "translated_text": ""}]
    analysis_data = await _run_analysis(pages, language)

    record = _new_record(user_id, language)
    _populate_record_from_analysis(record, analysis_data)

    session.add(record)
    session.commit()
    session.refresh(record)
    return record


async def analyze_contract_pdf(
    session: Session,
    user_id: uuid.UUID,
    file_bytes: bytes,
    language: str = "en",
) -> ContractAnalysis:
    """Upload and analyze a PDF contract.

    Extracts text from the PDF, sends it to Claude for clause-by-clause
    analysis, and stores the result in the database.

    Args:
        session: Synchronous DB session.
        user_id: ID of the requesting user.
        file_bytes: Raw PDF content.
        language: Language of the explanations ("en" or "de"); saved with
            the result.

    Returns:
        Newly created ContractAnalysis record. The upload's filename is never
        stored (it often contains personal data); a generic label is saved.

    Raises:
        ContractAnalysisFailedError: The analysis produced no clauses; nothing
            is saved.
    """
    import asyncio

    # Extract pages in a thread (pdfplumber is blocking)
    pages = await asyncio.to_thread(_extract_pages_from_bytes, file_bytes)

    language = normalize_language(language)
    analysis_data = await _run_analysis(pages, language)

    record = _new_record(user_id, language)
    _populate_record_from_analysis(record, analysis_data)

    session.add(record)
    session.commit()
    session.refresh(record)
    return record


def _stored_analysis(record: ContractAnalysis) -> dict[str, Any]:
    """The saved AI result of a record, in the analyzer's shape."""
    return {
        "summary": record.summary,
        "analyzed_clauses": record.analyzed_clauses or [],
        "notary_checklist": record.notary_checklist or [],
        "overall_risk_assessment": record.overall_risk_assessment,
        "overall_risk_explanation": record.overall_risk_explanation,
    }


async def reanalyze_contract(
    session: Session,
    record: ContractAnalysis,
    language: str,
) -> ContractAnalysis:
    """Write a saved analysis again in ``language`` and replace it.

    The contract itself is never stored (GDPR), so the AI explains the saved
    clauses again from their German quotes. Risk levels, quotes, the
    checklist priorities and the price are kept; the prose, the label and
    ``language`` change. The analysis keeps its creation date, so its
    retention period does not restart.

    Raises:
        ContractAnalysisFailedError: Nothing usable came back; the saved
            analysis is unchanged.
    """
    language = normalize_language(language)
    analysis_data = await _ask_analyzer(
        request_kaufvertrag_rewrite, _stored_analysis(record), language
    )

    record.summary = analysis_data.get("summary")
    record.analyzed_clauses = analysis_data.get("analyzed_clauses", [])
    record.notary_checklist = analysis_data.get("notary_checklist", [])
    record.overall_risk_explanation = analysis_data.get("overall_risk_explanation")
    record.language = language
    record.filename = build_analysis_label(record.created_at, language)
    session.add(record)
    session.commit()
    session.refresh(record)
    return record


def get_analysis_by_id(
    session: Session,
    analysis_id: uuid.UUID,
    user_id: uuid.UUID,
) -> ContractAnalysis:
    """Get a contract analysis by ID, scoped to the owning user.

    Raises:
        ContractAnalysisNotFoundError: If not found or not owned by user.
    """
    result = (
        session.execute(
            select(ContractAnalysis).where(
                ContractAnalysis.id == analysis_id,
                ContractAnalysis.user_id == user_id,
            )
        )
        .scalars()
        .first()
    )

    if not result:
        raise ContractAnalysisNotFoundError(f"Analysis {analysis_id} not found")
    return result


def get_analysis_by_share_id(
    session: Session,
    share_id: str,
) -> ContractAnalysis:
    """Get a contract analysis by its public share_id (no auth required).

    Raises:
        ContractAnalysisNotFoundError: If not found or not shared.
    """
    result = (
        session.execute(
            select(ContractAnalysis).where(ContractAnalysis.share_id == share_id)
        )
        .scalars()
        .first()
    )

    if not result:
        raise ContractAnalysisNotFoundError(f"Shared analysis {share_id} not found")
    return result


def list_analyses(
    session: Session,
    user_id: uuid.UUID,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[ContractAnalysis], int]:
    """List contract analyses for a user, newest first."""
    base_query = select(ContractAnalysis).where(ContractAnalysis.user_id == user_id)

    total = (
        session.execute(
            select(func.count()).select_from(base_query.subquery())
        ).scalar()
        or 0
    )

    offset = (page - 1) * page_size
    records = list(
        session.execute(
            base_query.order_by(ContractAnalysis.created_at.desc())
            .offset(offset)
            .limit(page_size)
        )
        .scalars()
        .all()
    )
    return records, total


def delete_analysis(
    session: Session,
    analysis_id: uuid.UUID,
    user_id: uuid.UUID,
) -> None:
    """Delete a contract analysis owned by the user; its share link goes with it.

    Raises:
        ContractAnalysisNotFoundError: If not found or not owned by user.
    """
    record = get_analysis_by_id(session, analysis_id, user_id)
    session.delete(record)
    session.commit()


def generate_share_id(
    session: Session,
    analysis_id: uuid.UUID,
    user_id: uuid.UUID,
) -> ContractAnalysis:
    """Generate or return an existing share_id for a contract analysis.

    Raises:
        ContractAnalysisNotFoundError: If analysis not found or not owned.
    """
    record = get_analysis_by_id(session, analysis_id, user_id)
    if not record.share_id:
        for _ in range(5):
            try:
                record.share_id = secrets.token_urlsafe(SHARE_ID_BYTES)
                session.add(record)
                session.commit()
                session.refresh(record)
                break
            except IntegrityError:
                session.rollback()
        else:
            logger.error(
                "share_id collision: failed to generate unique id for analysis %s after 5 attempts",
                analysis_id,
            )
            raise RuntimeError("Failed to generate a unique share_id after 5 attempts")
    return record
