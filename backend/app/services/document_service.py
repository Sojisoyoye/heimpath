"""Document upload, PDF extraction, and translation service.

Handles document lifecycle: upload, PDF text extraction, clause detection,
translation via Azure Translator, and risk warning collection.
"""

import asyncio
import logging
import os
import re
import secrets
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path

import sentry_sdk
from fastapi import HTTPException, status
from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from sqlmodel import Session as SyncSession

from app.core.config import settings
from app.core.db import engine as sync_engine
from app.models.document import (
    Document,
    DocumentStatus,
    DocumentTranslation,
    DocumentType,
)
from app.models.notification import Notification, NotificationType
from app.schemas.translation import SupportedLanguage, TranslationResponse
from app.services.ai_language import normalize_language
from app.services.clause_analyzer_service import (
    ClauseAnalysisError,
    analyze_kaufvertrag,
    request_kaufvertrag_analysis,
)
from app.services.clause_risk_analyzer_service import (
    ClauseRiskUnavailableError,
    analyze_clause_risks,
    request_clause_risks,
)
from app.services.document_type_analyzer_service import (
    DocumentTypeAnalysisUnavailableError,
    analyze_document_type,
    request_document_type_analysis,
)
from app.services.glossary_linker_service import link_glossary_terms
from app.services.notification_i18n import notification_copy
from app.services.notification_service import create_notification
from app.services.share_link_service import SHARE_ID_BYTES
from app.services.translation_service import (
    TranslationService,
    get_translation_service,
)

logger = logging.getLogger(__name__)

# Notification texts deliberately omit the uploaded filename: filenames often
# contain personal data and notifications outlive the document itself.
DOCUMENT_TRANSLATED_COPY = notification_copy("document_translated")
TRANSLATION_FAILED_COPY = notification_copy("translation_failed")

_MAX_NOTIFICATION_RETRIES = 3


# Regex patterns for German legal clause detection
CLAUSE_PATTERNS: list[tuple[str, str, str]] = [
    # (clause_type, pattern, risk_level)
    (
        "purchase_price",
        r"(?:Kaufpreis|kaufpreis)\s*(?:beträgt|:|\s)\s*(?:EUR|€)?\s*[\d.,]+",
        "high",
    ),
    (
        "deadline",
        r"(?:Frist|frist|Termin|termin|bis\s+(?:zum|spätestens))\s+\d{1,2}\.\s*\d{1,2}\.\s*\d{2,4}",
        "high",
    ),
    (
        "warranty_exclusion",
        r"(?:Gewährleistung|Sachmängelhaftung|Haftung)\s+(?:wird\s+)?(?:ausgeschlossen|ausschließen|entfällt)",
        "high",
    ),
    (
        "special_condition",
        r"(?:Sonderbedingung|Besondere\s+Vereinbarung|Auflage|Bedingung)\s*[:.]",
        "medium",
    ),
    (
        "financial_term",
        r"(?:Grundschuld|Hypothek|Darlehen|Zinsen|Tilgung|Annuität)\s*(?:in\s+Höhe\s+von|beträgt|:)?\s*(?:EUR|€)?\s*[\d.,]*",
        "medium",
    ),
]

# Keywords for document type detection
DOCUMENT_TYPE_KEYWORDS: dict[DocumentType, list[str]] = {
    DocumentType.KAUFVERTRAG: [
        "kaufvertrag",
        "purchase agreement",
        "notarvertrag",
        "kaufpreis",
        "veräußerung",
        "eigentumsübertragung",
        "auflassung",
    ],
    DocumentType.MIETVERTRAG: [
        "mietvertrag",
        "mieter",
        "vermieter",
        "miete",
        "kaltmiete",
        "warmmiete",
        "mietverhältnis",
        "kaution",
    ],
    DocumentType.EXPOSE: [
        "exposé",
        "expose",
        "objektbeschreibung",
        "lagebeschreibung",
        "wohnfläche",
        "zimmer",
        "baujahr",
        "energieausweis",
    ],
    DocumentType.NEBENKOSTENABRECHNUNG: [
        "nebenkostenabrechnung",
        "betriebskostenabrechnung",
        "heizkosten",
        "hausgeld",
        "umlageschlüssel",
    ],
    DocumentType.GRUNDBUCHAUSZUG: [
        "grundbuch",
        "grundbuchauszug",
        "abteilung",
        "flur",
        "flurstück",
        "bestandsverzeichnis",
        "eigentümer",
    ],
    DocumentType.TEILUNGSERKLAERUNG: [
        "teilungserklärung",
        "sondereigentum",
        "gemeinschaftseigentum",
        "miteigentumsanteil",
        "wohnungseigentum",
    ],
    DocumentType.HAUSGELDABRECHNUNG: [
        "hausgeldabrechnung",
        "wirtschaftsplan",
        "instandhaltungsrücklage",
        "verwaltergebühr",
        "rücklage",
    ],
    DocumentType.WOHNUNGSGRUNDRISS: [
        "grundriss",
        "wohnungsgrundriss",
        "raumaufteilung",
        "zimmer",
        "fläche",
        "wohnfläche",
        "skizze",
        "maßstab",
    ],
    DocumentType.WEG_PROTOKOLL: [
        "weg-protokoll",
        "protokoll der eigentümerversammlung",
        "eigentümerversammlung",
        "wohnungseigentümer",
        "sonderumlage",
        "instandhaltungsrücklage",
        "hausgeldabrechnung",
        "verwalter",
        "beschluss",
        "tagesordnung",
    ],
}

# Document types that receive structured AI analysis (excludes Kaufvertrag which
# uses the dedicated clause_analyzer_service instead)
TYPED_ANALYSIS_TYPES: frozenset[str] = frozenset(
    {
        DocumentType.GRUNDBUCHAUSZUG.value,
        DocumentType.TEILUNGSERKLAERUNG.value,
        DocumentType.MIETVERTRAG.value,
        DocumentType.WOHNUNGSGRUNDRISS.value,
        DocumentType.WEG_PROTOKOLL.value,
    }
)


PDF_MAGIC = b"%PDF-"


def validate_pdf_bytes(content: bytes) -> None:
    """Raise ValueError if content does not begin with the PDF magic bytes.

    Checking magic bytes prevents disguised files (HTML, JS polyglots, etc.)
    from being accepted regardless of what Content-Type the client sends.
    """
    if not content.startswith(PDF_MAGIC):
        raise ValueError("File does not appear to be a valid PDF")


def _detect_document_type(text: str) -> DocumentType:
    """Detect document type based on keyword frequency in extracted text."""
    text_lower = text.lower()
    scores: dict[DocumentType, int] = {}

    for doc_type, keywords in DOCUMENT_TYPE_KEYWORDS.items():
        score = sum(1 for kw in keywords if kw in text_lower)
        if score > 0:
            scores[doc_type] = score

    if not scores:
        return DocumentType.UNKNOWN

    return max(scores, key=scores.get)  # type: ignore[arg-type]


def _detect_clauses(text: str, page_number: int) -> list[dict]:
    """Detect legal clauses in text using regex patterns."""
    clauses = []
    for clause_type, pattern, risk_level in CLAUSE_PATTERNS:
        for match in re.finditer(pattern, text, re.IGNORECASE):
            clauses.append(
                {
                    "clause_type": clause_type,
                    "original_text": match.group(0).strip(),
                    "translated_text": "",
                    "page_number": page_number,
                    "risk_level": risk_level,
                }
            )
    return clauses


def _extract_pages_sync(file_path: str) -> list[dict]:
    """Extract text from PDF pages (blocking — run in thread)."""
    import pdfplumber

    pages = []
    with pdfplumber.open(file_path) as pdf:
        for i, page in enumerate(pdf.pages, start=1):
            text = page.extract_text() or ""
            pages.append(
                {"page_number": i, "original_text": text, "translated_text": ""}
            )
    return pages


def _count_pages_sync(file_path: str) -> int:
    """Count PDF pages (blocking — run in thread)."""
    import pdfplumber

    with pdfplumber.open(file_path) as pdf:
        return len(pdf.pages)


async def save_upload(
    session: AsyncSession,
    user_id: uuid.UUID,
    file_content: bytes,
    filename: str,
    is_premium: bool,
    journey_step_id: uuid.UUID | None = None,
) -> Document:
    """Validate, save, and register an uploaded PDF document.

    Args:
        session: Async database session.
        user_id: Owner's user ID.
        file_content: Raw file bytes.
        filename: Original filename.
        is_premium: Whether user has premium subscription.
        journey_step_id: Optional journey step to link the document to.

    Returns:
        Created Document database record.

    Raises:
        ValueError: If file exceeds size or page limits.
    """
    # Validate file size
    max_bytes = settings.MAX_FILE_SIZE_MB * 1024 * 1024
    if len(file_content) > max_bytes:
        raise ValueError(f"File exceeds maximum size of {settings.MAX_FILE_SIZE_MB} MB")

    # Validate magic bytes — reject disguised non-PDF files regardless of Content-Type
    validate_pdf_bytes(file_content)

    # Write file to disk using a UUID-only name so the original filename can never
    # introduce path traversal components (M6: sanitize stored file paths).
    upload_dir = Path(settings.UPLOAD_DIR).resolve()
    os.makedirs(upload_dir, exist_ok=True)

    stored_filename = f"{uuid.uuid4().hex}.pdf"
    file_path = str(upload_dir / stored_filename)

    with open(file_path, "wb") as f:
        f.write(file_content)

    # Any failure between writing the file and committing its row (page limit,
    # unparseable PDF, DB error) must not leave personal data on disk.
    try:
        page_count = await asyncio.to_thread(_count_pages_sync, file_path)

        max_pages = (
            settings.MAX_PAGES_PREMIUM if is_premium else settings.MAX_PAGES_FREE
        )
        if page_count > max_pages:
            raise ValueError(
                f"Document has {page_count} pages, exceeding the {max_pages}-page limit. "
                f"{'Get a HeimPath pass for more pages.' if not is_premium else 'Maximum pages exceeded.'}"
            )

        # Quick type detection from first pages
        pages = await asyncio.to_thread(_extract_pages_sync, file_path)
        combined_text = " ".join(p["original_text"] for p in pages[:3])
        document_type = _detect_document_type(combined_text)

        document = Document(
            user_id=user_id,
            journey_step_id=journey_step_id,
            original_filename=filename,
            stored_filename=stored_filename,
            file_path=file_path,
            file_size_bytes=len(file_content),
            page_count=page_count,
            document_type=document_type.value,
            status=DocumentStatus.UPLOADED.value,
        )
        session.add(document)
        await session.commit()
    except BaseException:
        try:
            os.remove(file_path)
        except OSError:
            logger.warning("Could not remove stored file after a failed upload")
        raise

    await session.refresh(document)
    return document


@dataclass
class _PageTranslationResult:
    """Outcome of translating the page texts of a document."""

    risk_warnings: list[dict] = field(default_factory=list)
    requires_manual_review: bool = False
    avg_confidence: float | None = None
    page_coverage: float = 1.0


@dataclass
class _AiAnalyses:
    """AI outputs saved with a document translation."""

    clauses: list[dict]
    kaufvertrag_analysis: dict | None
    type_analysis: dict | None
    glossary_links: list[dict]


async def _load_document(
    session: AsyncSession, document_id: uuid.UUID
) -> Document | None:
    """Load a document by id, or None when it no longer exists."""
    result = await session.execute(select(Document).where(Document.id == document_id))
    return result.scalar_one_or_none()


def _detect_all_clauses(pages: list[dict]) -> list[dict]:
    """Detect legal clauses on every page, in page order."""
    clauses: list[dict] = []
    for page in pages:
        clauses.extend(_detect_clauses(page["original_text"], page["page_number"]))
    return clauses


def _require_coverage(kind: str, translated: int, total: int) -> float:
    """Return the translated share; raise when it is below the threshold."""
    coverage = translated / total
    if coverage < settings.TRANSLATION_COVERAGE_THRESHOLD:
        raise RuntimeError(
            f"Incomplete {kind} translation: "
            f"{translated}/{total} {kind}s translated "
            f"(coverage={coverage:.1%}, "
            f"minimum={settings.TRANSLATION_COVERAGE_THRESHOLD:.0%})"
        )
    return coverage


def _page_risk_warnings(
    translation: TranslationResponse, page_number: int
) -> list[dict]:
    """Risk warnings of one translated page."""
    return [
        {
            "original_term": warning.original_term,
            "translated_term": warning.translated_term,
            "risk_level": warning.risk_level.value,
            "explanation": warning.explanation,
            "page_number": page_number,
        }
        for warning in translation.legal_warnings
    ]


def _apply_page_translations(
    pages: list[dict], translations: list[TranslationResponse]
) -> list[dict]:
    """Copy translations onto the non-empty pages; return their risk warnings."""
    warnings: list[dict] = []
    remaining = iter(translations)
    for page in pages:
        if not page["original_text"].strip():
            continue
        translation = next(remaining, None)
        if translation is None:
            break
        page["translated_text"] = translation.translation.translated_text
        warnings.extend(_page_risk_warnings(translation, page["page_number"]))
    return warnings


def _apply_clause_translations(
    clauses: list[dict], translations: list[TranslationResponse]
) -> None:
    """Copy translations onto the clauses that have text."""
    remaining = iter(translations)
    for clause in clauses:
        if not clause["original_text"].strip():
            continue
        translation = next(remaining, None)
        if translation is None:
            break
        clause["translated_text"] = translation.translation.translated_text


def _confidence_metrics(
    document_id: uuid.UUID, translations: list[TranslationResponse]
) -> tuple[float, bool]:
    """Average page confidence and whether a manual review is needed."""
    confidences: list[float] = [t.translation.confidence for t in translations]
    if not confidences:
        return 1.0, False
    avg_confidence = sum(confidences) / len(confidences)
    low_count = sum(
        1 for c in confidences if c < settings.TRANSLATION_CONFIDENCE_THRESHOLD
    )
    requires_manual_review = low_count / len(confidences) > 0.20
    if requires_manual_review:
        logger.warning(
            "Document %s: %d/%d pages below confidence threshold (avg=%.2f)",
            document_id,
            low_count,
            len(confidences),
            avg_confidence,
        )
    return avg_confidence, requires_manual_review


async def _translate_pages(
    translation_service: TranslationService, pages: list[dict], document_id: uuid.UUID
) -> _PageTranslationResult:
    """Translate the page texts German -> English, with legal warnings."""
    page_texts = [p["original_text"] for p in pages if p["original_text"].strip()]
    if not page_texts:
        return _PageTranslationResult()
    batch_result = await translation_service.batch_translate(
        texts=page_texts,
        source_language=SupportedLanguage.GERMAN,
        target_language=SupportedLanguage.ENGLISH,
        include_legal_warnings=True,
    )
    translations = batch_result.translations
    # Coverage gate — fail fast before mapping if Azure returned too few
    page_coverage = _require_coverage("page", len(translations), len(page_texts))
    risk_warnings = _apply_page_translations(pages, translations)
    avg_confidence, requires_manual_review = _confidence_metrics(
        document_id, translations
    )
    return _PageTranslationResult(
        risk_warnings=risk_warnings,
        requires_manual_review=requires_manual_review,
        avg_confidence=avg_confidence,
        page_coverage=page_coverage,
    )


async def _translate_clauses(
    translation_service: TranslationService, clauses: list[dict]
) -> None:
    """Translate the detected clause texts German -> English in place."""
    clause_texts = [c["original_text"] for c in clauses if c["original_text"].strip()]
    if not clause_texts:
        return
    clause_batch = await translation_service.batch_translate(
        texts=clause_texts,
        source_language=SupportedLanguage.GERMAN,
        target_language=SupportedLanguage.ENGLISH,
        include_legal_warnings=False,
    )
    translations = clause_batch.translations
    _require_coverage("clause", len(translations), len(clause_texts))
    _apply_clause_translations(clauses, translations)


async def _translate_document_text(
    pages: list[dict], clauses: list[dict], document_id: uuid.UUID
) -> _PageTranslationResult:
    """Translate pages and clauses via Azure Translator, when it is configured."""
    translation_service = get_translation_service()
    if not translation_service:
        return _PageTranslationResult()
    result = await _translate_pages(translation_service, pages, document_id)
    await _translate_clauses(translation_service, clauses)
    return result


def _dedupe_warnings(warnings: list[dict]) -> list[dict]:
    """Keep the first risk warning per original term."""
    seen_terms: set[str] = set()
    unique_warnings: list[dict] = []
    for warning in warnings:
        if warning["original_term"] not in seen_terms:
            seen_terms.add(warning["original_term"])
            unique_warnings.append(warning)
    return unique_warnings


async def _run_ai_analyses(
    session: AsyncSession,
    document_id: uuid.UUID,
    document_type: str,
    pages: list[dict],
    clauses: list[dict],
    language: str,
) -> _AiAnalyses:
    """Clause risks, the type-specific analyses and glossary links.

    The analyses are written in ``language``; the glossary links come from
    the original German text.
    """
    # AI-powered clause risk annotation (all document types)
    annotated_clauses = await analyze_clause_risks(clauses, language)

    # Kaufvertrag documents use the dedicated clause analyzer
    kaufvertrag_analysis = None
    if document_type == DocumentType.KAUFVERTRAG.value:
        kaufvertrag_analysis = await analyze_kaufvertrag(pages, document_type, language)

    type_analysis = None
    if document_type in TYPED_ANALYSIS_TYPES:
        type_analysis = await analyze_document_type(pages, document_type, language)

    glossary_links = await link_glossary_terms(session, document_id, pages)
    return _AiAnalyses(
        clauses=annotated_clauses,
        kaufvertrag_analysis=kaufvertrag_analysis,
        type_analysis=type_analysis,
        glossary_links=glossary_links,
    )


class DocumentReanalysisError(Exception):
    """The AI analyses could not be written again; nothing was changed."""


# Clause fields written by the AI risk pass; dropped before it runs again so
# no text in the old language survives.
_CLAUSE_AI_FIELDS = ("risk_reason", "confidence_level", "confidence_score")


def _without_ai_fields(clause: dict) -> dict:
    return {k: v for k, v in clause.items() if k not in _CLAUSE_AI_FIELDS}


async def _rerun_clause_risks(clauses: list[dict], language: str) -> list[dict]:
    """The stored clauses with their AI risk notes written again."""
    if not any(c.get("risk_reason") for c in clauses):
        # The AI never annotated them (heuristics only): nothing to rewrite.
        return clauses
    return await request_clause_risks(
        [_without_ai_fields(c) for c in clauses], language
    )


async def _rerun_ai_analyses(
    translation: DocumentTranslation, document_type: str, language: str
) -> tuple[list[dict], dict | None, dict | None]:
    """Run again, in ``language``, each AI analysis the translation holds.

    Uses the saved page texts; the page translation is not repeated.

    Raises:
        DocumentReanalysisError: An analysis failed; nothing should be saved.
    """
    pages = [dict(page) for page in translation.translated_pages or []]
    clauses = [dict(clause) for clause in translation.clauses_detected or []]
    kaufvertrag_analysis = translation.kaufvertrag_analysis
    type_analysis = translation.type_analysis
    try:
        clauses = await _rerun_clause_risks(clauses, language)
        if kaufvertrag_analysis:
            kaufvertrag_analysis = await request_kaufvertrag_analysis(pages, language)
        if type_analysis:
            type_analysis = await request_document_type_analysis(
                pages, document_type, language
            )
    except (
        ClauseAnalysisError,
        ClauseRiskUnavailableError,
        DocumentTypeAnalysisUnavailableError,
    ) as exc:
        raise DocumentReanalysisError(str(exc)) from exc
    return clauses, kaufvertrag_analysis, type_analysis


async def reanalyze_document(
    session: AsyncSession, document: Document, language: str
) -> None:
    """Write a processed document's AI analyses again in ``language``.

    Re-runs the clause risk notes and the Kaufvertrag or document-type
    analysis that the saved result holds, from the saved page texts, and
    replaces them together with ``language``. The German -> English page
    translation and the glossary links stay as they are. All or nothing: when
    any analysis fails, the saved result is left unchanged.

    Raises:
        DocumentReanalysisError: An analysis failed; nothing was changed.
    """
    translation = document.translation
    language = normalize_language(language)
    clauses, kaufvertrag_analysis, type_analysis = await _rerun_ai_analyses(
        translation, document.document_type, language
    )
    translation.clauses_detected = clauses
    translation.kaufvertrag_analysis = kaufvertrag_analysis
    translation.type_analysis = type_analysis
    translation.language = language
    await session.commit()


def _build_translation_record(
    document_id: uuid.UUID,
    language: str,
    pages: list[dict],
    page_result: _PageTranslationResult,
    analyses: _AiAnalyses,
    processing_started_at: datetime,
) -> DocumentTranslation:
    """The translation row saved for a processed document."""
    return DocumentTranslation(
        document_id=document_id,
        source_language="de",
        target_language="en",
        language=language,
        translated_pages=pages,
        clauses_detected=analyses.clauses,
        risk_warnings=_dedupe_warnings(page_result.risk_warnings),
        kaufvertrag_analysis=analyses.kaufvertrag_analysis,
        type_analysis=analyses.type_analysis,
        glossary_links=analyses.glossary_links or None,
        processing_started_at=processing_started_at,
        processing_completed_at=datetime.now(timezone.utc),
        requires_manual_review=page_result.requires_manual_review,
        translation_confidence_score=page_result.avg_confidence,
        partial_translation_coverage=page_result.page_coverage,
    )


async def _schedule_notification_retry(
    session: AsyncSession, document: Document
) -> None:
    """Record a failed notification so the retry task picks it up."""
    try:
        document.notification_failure_count = (
            document.notification_failure_count or 0
        ) + 1
        document.notification_retry_at = datetime.now(timezone.utc) + timedelta(
            minutes=5
        )
        await session.commit()
    except Exception:
        logger.exception(
            "Failed to persist notification retry fields for document %s",
            document.id,
        )


async def _notify_owner(
    session: AsyncSession,
    document: Document,
    notification_type: NotificationType,
    copy: dict,
    failure_message: str,
) -> None:
    """Notify the document owner; on failure, report it and schedule a retry."""
    try:
        with SyncSession(sync_engine) as sync_session:
            create_notification(
                sync_session,
                user_id=document.user_id,
                type=notification_type,
                action_url=f"/documents/{document.id}",
                **copy,
            )
    except Exception:
        sentry_sdk.capture_exception(
            extras={
                "document_id": str(document.id),
                "user_id": str(document.user_id),
            }
        )
        logger.exception(failure_message)
        await _schedule_notification_retry(session, document)


async def _process_loaded_document(
    session: AsyncSession, document_id: uuid.UUID, language: str
) -> None:
    """Extract, translate and analyse a document, then save the results."""
    document = await _load_document(session, document_id)
    if not document:
        logger.error("Document %s not found for processing", document_id)
        return

    document.status = DocumentStatus.PROCESSING.value
    await session.commit()
    processing_started_at = datetime.now(timezone.utc)

    pages = await asyncio.to_thread(_extract_pages_sync, document.file_path)
    clauses = _detect_all_clauses(pages)
    page_result = await _translate_document_text(pages, clauses, document_id)
    analyses = await _run_ai_analyses(
        session, document_id, document.document_type, pages, clauses, language
    )

    session.add(
        _build_translation_record(
            document_id,
            language,
            pages,
            page_result,
            analyses,
            processing_started_at,
        )
    )
    document.status = DocumentStatus.COMPLETED.value
    await session.commit()
    logger.info("Document %s processed successfully", document_id)

    await _notify_owner(
        session,
        document,
        NotificationType.DOCUMENT_TRANSLATED,
        DOCUMENT_TRANSLATED_COPY,
        "Failed to send document translation notification",
    )


async def _mark_failed(
    session: AsyncSession, document_id: uuid.UUID, error: Exception
) -> None:
    """Mark the document failed and tell its owner."""
    try:
        document = await _load_document(session, document_id)
        if not document:
            return
        document.status = DocumentStatus.FAILED.value
        document.error_message = str(error)[:1000]
        await session.commit()

        await _notify_owner(
            session,
            document,
            NotificationType.TRANSLATION_FAILED,
            TRANSLATION_FAILED_COPY,
            "Failed to send translation failure notification",
        )
    except Exception:
        logger.exception("Failed to update document status to failed")


async def process_document(  # type: ignore[type-arg]
    document_id: uuid.UUID,
    session_factory,
    language: str = "en",
) -> None:
    """Background task: extract text, translate, detect clauses, save results.

    Args:
        document_id: ID of the document to process.
        session_factory: Async session factory (AsyncSessionLocal) for
            creating a new session outside the request lifecycle.
        language: Language of the AI analyses ("en" or "de"). The page
            translation itself stays German -> English.
    """
    language = normalize_language(language)
    async with session_factory() as session:
        try:
            await _process_loaded_document(session, document_id, language)
        except Exception as e:
            logger.exception("Failed to process document %s", document_id)
            await _mark_failed(session, document_id, e)


async def get_document(
    session: AsyncSession,
    document_id: uuid.UUID,
    user_id: uuid.UUID,
) -> Document | None:
    """Get a document with its translation, checking ownership.

    Args:
        session: Async database session.
        document_id: Document UUID.
        user_id: User UUID for ownership check.

    Returns:
        Document with translation loaded, or None if not found / not owned.
    """
    result = await session.execute(
        select(Document)
        .options(selectinload(Document.translation))
        .where(Document.id == document_id, Document.user_id == user_id)
    )
    return result.scalar_one_or_none()


async def list_documents(
    session: AsyncSession,
    user_id: uuid.UUID,
    page: int = 1,
    page_size: int = 20,
    search: str | None = None,
    document_type: str | None = None,
    status_filter: str | None = None,
) -> tuple[list[Document], int]:
    """Get paginated list of user's documents with optional filters.

    Args:
        session: Async database session.
        user_id: User UUID.
        page: Page number (1-indexed).
        page_size: Items per page.
        search: Optional search term for filename.
        document_type: Optional document type filter.
        status_filter: Optional status filter.

    Returns:
        Tuple of (documents list, total count).
    """
    # Build base filter
    conditions = [Document.user_id == user_id]
    if search:
        # Escape LIKE wildcards to prevent injection via %, _, \
        escaped = search.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        conditions.append(Document.original_filename.ilike(f"%{escaped}%", escape="\\"))
    if document_type:
        conditions.append(Document.document_type == document_type)
    if status_filter:
        conditions.append(Document.status == status_filter)

    # Count total
    count_query = select(func.count()).select_from(Document).where(*conditions)
    count_result = await session.execute(count_query)
    total = count_result.scalar() or 0

    # Fetch page
    offset = (page - 1) * page_size
    result = await session.execute(
        select(Document)
        .where(*conditions)
        .order_by(Document.created_at.desc())
        .offset(offset)
        .limit(page_size)
        .options(selectinload(Document.translation))
    )
    documents = list(result.scalars().all())

    return documents, total


async def generate_share_id(
    session: AsyncSession,
    document_id: uuid.UUID,
    user_id: uuid.UUID,
) -> Document:
    """Generate a share_id for a completed document.

    Args:
        session: Async database session.
        document_id: Document UUID.
        user_id: User UUID for ownership check.

    Returns:
        Updated Document with share_id set.

    Raises:
        HTTPException: If document not found, not owned, or not completed.
    """
    result = await session.execute(
        select(Document).where(Document.id == document_id, Document.user_id == user_id)
    )
    document = result.scalar_one_or_none()
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )

    if document.status != DocumentStatus.COMPLETED.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only completed documents can be shared",
        )

    # Reuse existing share_id if already generated
    if not document.share_id:
        document.share_id = secrets.token_urlsafe(SHARE_ID_BYTES)
        await session.commit()
        await session.refresh(document)

    return document


async def get_by_share_id(
    session: AsyncSession,
    share_id: str,
) -> Document:
    """Get a document by share_id (no auth required).

    Args:
        session: Async database session.
        share_id: The share token.

    Returns:
        Document with translation loaded.

    Raises:
        HTTPException: If shared document not found.
    """
    result = await session.execute(
        select(Document)
        .options(selectinload(Document.translation))
        .where(Document.share_id == share_id)
    )
    document = result.scalar_one_or_none()
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Shared document not found",
        )
    return document


async def delete_document(
    session: AsyncSession,
    document_id: uuid.UUID,
    user_id: uuid.UUID,
) -> None:
    """Delete a document with ownership check.

    Removes the file from disk and deletes the database record.

    Args:
        session: Async database session.
        document_id: Document UUID.
        user_id: User UUID for ownership check.

    Raises:
        HTTPException: If document not found or not owned.
    """
    result = await session.execute(
        select(Document).where(Document.id == document_id, Document.user_id == user_id)
    )
    document = result.scalar_one_or_none()
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )

    # Remove file from disk (async to avoid blocking the event loop)
    if document.file_path and os.path.exists(document.file_path):
        await asyncio.to_thread(os.remove, document.file_path)

    # Notifications linking to the document would outlive it (and dangle).
    await session.execute(
        delete(Notification).where(
            Notification.action_url == f"/documents/{document_id}"
        )
    )
    await session.delete(document)
    await session.commit()


async def get_documents_by_step_id(
    session: AsyncSession,
    step_id: uuid.UUID,
    user_id: uuid.UUID,
) -> list[Document]:
    """Get all documents linked to a journey step, owned by user.

    Args:
        session: Async database session.
        step_id: Journey step UUID.
        user_id: User UUID for ownership check.

    Returns:
        List of documents linked to the step.
    """
    result = await session.execute(
        select(Document)
        .where(Document.journey_step_id == step_id, Document.user_id == user_id)
        .order_by(Document.created_at.desc())
        .options(selectinload(Document.translation))
    )
    return list(result.scalars().all())


async def mark_stuck_documents_failed(
    session: AsyncSession, timeout_minutes: int = 10
) -> int:
    """Mark PROCESSING documents older than timeout_minutes as FAILED.

    Uses a bulk UPDATE to avoid loading rows into Python. updated_at is used
    as the staleness heuristic; note that mid-flight writes by the worker could
    refresh updated_at, potentially extending the window before cleanup fires.

    Called by APScheduler every 5 minutes to recover stuck documents.
    Returns count of documents marked failed.
    """
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=timeout_minutes)
    result = await session.execute(
        update(Document)
        .where(
            Document.status == DocumentStatus.PROCESSING.value,
            Document.updated_at < cutoff,
        )
        .values(
            status=DocumentStatus.FAILED.value,
            error_message="Processing timeout - please retry",
        )
        .returning(Document.id)
    )
    affected_ids = result.scalars().all()
    count = len(affected_ids)
    if count:
        await session.commit()
        logger.warning("Marked %d stuck document(s) as failed: %s", count, affected_ids)
    return count


async def count_user_documents(
    session: AsyncSession,
    user_id: uuid.UUID,
) -> int:
    """Count total documents uploaded by a user.

    Args:
        session: Async database session.
        user_id: User UUID.

    Returns:
        Total document count.
    """
    result = await session.execute(
        select(func.count()).select_from(Document).where(Document.user_id == user_id)
    )
    return result.scalar() or 0
