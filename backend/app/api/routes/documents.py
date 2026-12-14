"""Document upload and translation API endpoints.

Provides endpoints for uploading German real estate PDFs, checking
processing status, and retrieving translations with clause detection
and risk warnings.
"""

import logging
import uuid
from datetime import datetime, timezone

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from pydantic import ValidationError
from sqlalchemy.exc import IntegrityError

from app.api.deps import (
    AsyncSessionDep,
    CurrentUser,
    RequestLanguage,
    require_csrf_header,
    share_view_rate_limit,
)
from app.core.config import settings
from app.core.data_retention import get_document_expiry
from app.models.document import (
    Document,
    DocumentStatus,
    DocumentTranslation,
    DocumentType,
)
from app.schemas.document import (
    DocumentDetailResponse,
    DocumentListResponse,
    DocumentShareResponse,
    DocumentStatusResponse,
    DocumentSummary,
    DocumentTranslationResponse,
    DocumentUploadResponse,
    DocumentUsageResponse,
    KaufvertragAnalysis,
)
from app.services import document_service, rate_limit_service
from app.services.ai_language import normalize_language
from app.services.entitlements import has_paid_access
from app.services.legal_term_i18n import localize_warning_dicts
from app.services.pass_service import effective_tier
from app.tasks.document_tasks import process_document_task

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/documents", tags=["documents"])

# Maximum number of user-initiated retries for a failed document.
# Note: Celery's own auto-retry limit (_CELERY_MAX_RETRIES in document_tasks.py)
# is separate — it controls automatic retries on transient errors, not user retries.
MAX_USER_RETRIES = 3

# Neutral name served instead of the uploaded filename on public share links.
_SHARED_FILENAME = "document.pdf"

_DOCUMENT_UPGRADE_CTA = "Sign up to see the full translation — all pages, detected clauses, and risk warnings."


def _parse_kaufvertrag_analysis(
    data: dict | None, document_id: object
) -> KaufvertragAnalysis | None:
    """Validate the stored Kaufvertrag analysis; None when absent or malformed.

    The AI output is stored as returned, so a malformed row must not break
    the whole document response.
    """
    if not data:
        return None
    try:
        return KaufvertragAnalysis.model_validate(data)
    except ValidationError:
        logger.warning(
            "Stored Kaufvertrag analysis of document %s is malformed; omitted",
            document_id,
        )
        return None


def _build_translation_response(
    t: DocumentTranslation, reader_language: str = "en"
) -> DocumentTranslationResponse:
    """Build DocumentTranslationResponse from a DocumentTranslation row.

    The rule-based risk notes are shown in ``reader_language``; the AI
    analyses stay in the language they were written in (``language``).
    """
    return DocumentTranslationResponse(
        id=str(t.id),
        document_id=str(t.document_id),
        source_language=t.source_language,
        target_language=t.target_language,
        language=normalize_language(t.language),
        translated_pages=t.translated_pages or [],
        clauses_detected=t.clauses_detected or [],
        risk_warnings=localize_warning_dicts(t.risk_warnings or [], reader_language),
        kaufvertrag_analysis=_parse_kaufvertrag_analysis(
            t.kaufvertrag_analysis, t.document_id
        ),
        type_analysis=t.type_analysis or None,
        glossary_links=t.glossary_links or [],
        processing_started_at=t.processing_started_at,
        processing_completed_at=t.processing_completed_at,
        requires_manual_review=bool(t.requires_manual_review),
        translation_confidence_score=t.translation_confidence_score,
        partial_translation_coverage=t.partial_translation_coverage,
    )


def _build_detail_response(
    document: Document, reader_language: str = "en"
) -> DocumentDetailResponse:
    """Build DocumentDetailResponse from a Document model instance."""
    translation_response = None
    if document.translation:
        translation_response = _build_translation_response(
            document.translation, reader_language
        )

    return DocumentDetailResponse(
        id=str(document.id),
        original_filename=document.original_filename,
        file_size_bytes=document.file_size_bytes,
        page_count=document.page_count,
        document_type=document.document_type,
        status=document.status,
        error_message=document.error_message,
        share_id=document.share_id,
        journey_step_id=document.journey_step_id,
        created_at=document.created_at,
        translation=translation_response,
    )


def _enforce_upload_limits(user_id: uuid.UUID) -> None:
    """Consume one upload slot (burst and hourly); raise 429 when used up."""
    user_id_str = str(user_id)

    # Burst check first (tighter constraint — 3/minute)
    burst_info = rate_limit_service.record_document_upload_burst(user_id_str)
    if burst_info.is_locked:
        retry_after = rate_limit_service.retry_after_seconds(
            burst_info, rate_limit_service.UPLOAD_BURST_LOCKOUT
        )
        logger.warning("Document upload burst limit exceeded for user %s", user_id)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many uploads. Wait a minute before trying again.",
            headers={"Retry-After": str(retry_after)},
        )

    # Hourly check (10/hour)
    hourly_info = rate_limit_service.record_document_upload_hourly(user_id_str)
    if hourly_info.is_locked:
        retry_after = rate_limit_service.retry_after_seconds(
            hourly_info, rate_limit_service.UPLOAD_HOURLY_LOCKOUT
        )
        logger.warning("Document upload hourly limit exceeded for user %s", user_id)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Upload limit reached. You can upload up to {rate_limit_service.UPLOAD_HOURLY_MAX} documents per hour.",
            headers={"Retry-After": str(retry_after)},
        )


@router.post(
    "/upload",
    response_model=DocumentUploadResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_csrf_header)],
)
async def upload_document(
    file: UploadFile,
    current_user: CurrentUser,
    session: AsyncSessionDep,
    language: RequestLanguage,
    journey_step_id: uuid.UUID | None = Query(default=None),
) -> DocumentUploadResponse:
    """
    Upload a German real estate PDF document for translation.

    Accepts PDF files up to 20 MB. The document will be queued for
    background processing including text extraction, translation,
    clause detection, and risk warnings.

    **Page limits:**
    - Free tier: 10 pages
    - Premium/Enterprise: 20 pages

    **Rate limits:**
    - 3 uploads per minute (burst)
    - 10 uploads per hour
    """
    _enforce_upload_limits(current_user.id)

    if file.content_type != "application/pdf":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF files are accepted",
        )

    max_bytes = settings.MAX_FILE_SIZE_MB * 1024 * 1024
    content = await file.read(max_bytes + 1)
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty",
        )
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File exceeds maximum size of {settings.MAX_FILE_SIZE_MB} MB",
        )
    try:
        document_service.validate_pdf_bytes(content)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )

    is_premium = has_paid_access(current_user)

    try:
        document = await document_service.save_upload(
            session=session,
            user_id=current_user.id,
            file_content=content,
            filename=file.filename or "document.pdf",
            is_premium=is_premium,
            journey_step_id=journey_step_id,
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )
    except IntegrityError as e:
        if journey_step_id is not None and "journey_step_id" in str(e.orig):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid journey_step_id: step does not exist",
            )
        raise

    # Queue processing via Celery
    task = process_document_task.delay(str(document.id), language)
    # Store celery task ID (best-effort; not critical to the response)
    try:
        document.celery_task_id = task.id
        await session.commit()
    except Exception:
        logger.warning(
            "Failed to persist celery_task_id for document %s",
            document.id,
            exc_info=True,
        )

    return DocumentUploadResponse(
        id=str(document.id),
        original_filename=document.original_filename,
        file_size_bytes=document.file_size_bytes,
        page_count=document.page_count,
        document_type=document.document_type,
        status=document.status,
        journey_step_id=document.journey_step_id,
    )


@router.get("/usage", response_model=DocumentUsageResponse)
async def get_usage(
    current_user: CurrentUser,
    session: AsyncSessionDep,
) -> DocumentUsageResponse:
    """
    Get document usage information for the current user.

    Returns the number of documents uploaded and the page-per-document limit
    based on the user's subscription tier.
    """
    count = await document_service.count_user_documents(
        session=session, user_id=current_user.id
    )

    is_premium = has_paid_access(current_user)

    return DocumentUsageResponse(
        documents_used=count,
        page_limit=settings.MAX_PAGES_PREMIUM
        if is_premium
        else settings.MAX_PAGES_FREE,
        subscription_tier=effective_tier(current_user).value,
    )


@router.get(
    "/shared/{share_id}",
    dependencies=[Depends(share_view_rate_limit)],
)
async def get_shared_document(
    share_id: str,
    session: AsyncSessionDep,
    language: RequestLanguage,
) -> DocumentDetailResponse:
    """Get a shared document by share_id (no authentication required).

    Returns document metadata and the first translated page only.
    Full translation requires an authenticated subscription. The uploaded
    filename and the owner's journey step are not shared.
    """
    document = await document_service.get_by_share_id(session, share_id)
    response = _build_detail_response(document, language)
    # Uploaded filenames often contain names or addresses; the journey step
    # and processing errors belong to the owner.
    response.original_filename = _SHARED_FILENAME
    response.journey_step_id = None
    response.error_message = None
    # Restrict shared preview: keep only the first translated page and
    # explicitly zero all premium-only fields so any future additions to
    # _build_detail_response cannot accidentally leak premium content.
    if response.translation:
        response.translation.translated_pages = response.translation.translated_pages[
            :1
        ]
        response.translation.clauses_detected = []
        response.translation.risk_warnings = []
        response.translation.kaufvertrag_analysis = None
        response.translation.type_analysis = None
        response.translation.glossary_links = []
    response.requires_subscription = True
    response.upgrade_cta = _DOCUMENT_UPGRADE_CTA
    return response


@router.get("/by-step/{step_id}", response_model=list[DocumentSummary])
async def get_documents_by_step(
    step_id: uuid.UUID,
    current_user: CurrentUser,
    session: AsyncSessionDep,
) -> list[DocumentSummary]:
    """
    Get all documents linked to a journey step.

    Returns documents owned by the current user that were uploaded
    for the specified journey step.
    """
    documents = await document_service.get_documents_by_step_id(
        session=session,
        step_id=step_id,
        user_id=current_user.id,
    )
    return [
        DocumentSummary(
            id=str(doc.id),
            original_filename=doc.original_filename,
            file_size_bytes=doc.file_size_bytes,
            page_count=doc.page_count,
            document_type=doc.document_type,
            status=doc.status,
            share_id=doc.share_id,
            journey_step_id=doc.journey_step_id,
            created_at=doc.created_at,
        )
        for doc in documents
    ]


@router.get("/", response_model=DocumentListResponse)
async def list_documents(
    current_user: CurrentUser,
    session: AsyncSessionDep,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=200),
    document_type: DocumentType | None = Query(default=None),
    document_status: DocumentStatus | None = Query(default=None, alias="status"),
) -> DocumentListResponse:
    """
    Get paginated list of the current user's uploaded documents.

    Supports optional filtering by search term, document type, and status.
    """
    documents, total = await document_service.list_documents(
        session=session,
        user_id=current_user.id,
        page=page,
        page_size=page_size,
        search=search,
        document_type=document_type.value if document_type else None,
        status_filter=document_status.value if document_status else None,
    )

    return DocumentListResponse(
        data=[
            DocumentSummary(
                id=str(doc.id),
                original_filename=doc.original_filename,
                file_size_bytes=doc.file_size_bytes,
                page_count=doc.page_count,
                document_type=doc.document_type,
                status=doc.status,
                share_id=doc.share_id,
                journey_step_id=doc.journey_step_id,
                created_at=doc.created_at,
            )
            for doc in documents
        ],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{document_id}", response_model=DocumentDetailResponse)
async def get_document(
    document_id: str,
    current_user: CurrentUser,
    session: AsyncSessionDep,
    language: RequestLanguage,
) -> DocumentDetailResponse:
    """
    Get full document details including translation if completed.
    """
    document = await _owned_document(session, document_id, current_user.id)
    return _build_detail_response(document, language)


async def _owned_document(
    session: AsyncSessionDep, document_id: str, user_id: uuid.UUID
) -> Document:
    """The user's document with its translation; 404 for anyone else."""
    document = await document_service.get_document(
        session=session, document_id=document_id, user_id=user_id
    )
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )
    return document


_REANALYSIS_UNAVAILABLE_DETAIL = {
    "code": "analysis_unavailable",
    "message": (
        "The analysis service is unavailable right now. Nothing was changed. "
        "Please try again in a few minutes."
    ),
}


def _require_page_allowance(document: Document, user: CurrentUser) -> None:
    """403 when the document has more pages than the user's plan allows now.

    The page limit was checked at upload; a pass may have ended since, and a
    new analysis must not get around the free limit.
    """
    is_premium = has_paid_access(user)
    max_pages = settings.MAX_PAGES_PREMIUM if is_premium else settings.MAX_PAGES_FREE
    if document.page_count > max_pages:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                f"Document has {document.page_count} pages, exceeding the "
                f"{max_pages}-page limit. Get a HeimPath pass for more pages."
            ),
        )


@router.post(
    "/{document_id}/reanalyze",
    response_model=DocumentDetailResponse,
    responses={
        status.HTTP_403_FORBIDDEN: {"description": "Over the plan's page limit"},
        status.HTTP_404_NOT_FOUND: {"description": "Document not found"},
        status.HTTP_409_CONFLICT: {"description": "Document is not processed yet"},
        status.HTTP_429_TOO_MANY_REQUESTS: {"description": "Upload limit reached"},
        status.HTTP_503_SERVICE_UNAVAILABLE: {
            "description": "The AI did not answer; the analyses are unchanged"
        },
    },
)
async def reanalyze_document(
    document_id: str,
    current_user: CurrentUser,
    session: AsyncSessionDep,
    language: RequestLanguage,
) -> DocumentDetailResponse:
    """Write a document's AI analyses again in the request language.

    Replaces the clause risk notes and the Kaufvertrag or document-type
    analysis with new ones in the request language. The German -> English
    page translation is kept. A document whose analyses are already in the
    request language is returned unchanged, without an AI call. Otherwise it
    counts against the same limits as an upload.

    **Rate limits:**
    - 3 per minute and 10 per hour (shared with uploads)
    """
    document = await _owned_document(session, document_id, current_user.id)
    translation = document.translation
    if document.status != DocumentStatus.COMPLETED.value or translation is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only processed documents can be analysed again",
        )

    if normalize_language(translation.language) != language:
        _require_page_allowance(document, current_user)
        _enforce_upload_limits(current_user.id)
        try:
            await document_service.reanalyze_document(session, document, language)
        except document_service.DocumentReanalysisError:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=_REANALYSIS_UNAVAILABLE_DETAIL,
            ) from None

    return _build_detail_response(document, language)


@router.post("/{document_id}/share", response_model=DocumentShareResponse)
async def share_document(
    document_id: str,
    current_user: CurrentUser,
    session: AsyncSessionDep,
) -> DocumentShareResponse:
    """
    Generate a shareable link for a completed document.

    Returns the existing share_id if one was already generated.
    """
    document = await document_service.generate_share_id(
        session=session,
        document_id=document_id,
        user_id=current_user.id,
    )

    return DocumentShareResponse(
        id=str(document.id),
        share_id=document.share_id,
    )


@router.delete(
    "/{document_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_document(
    document_id: str,
    current_user: CurrentUser,
    session: AsyncSessionDep,
) -> None:
    """
    Delete a document and its associated file.
    """
    await document_service.delete_document(
        session=session,
        document_id=document_id,
        user_id=current_user.id,
    )


@router.get("/{document_id}/translation", response_model=DocumentTranslationResponse)
async def get_document_translation(
    document_id: str,
    current_user: CurrentUser,
    session: AsyncSessionDep,
    language: RequestLanguage,
) -> DocumentTranslationResponse:
    """
    Get translation results for a document.

    Returns 409 if the document has not finished processing yet.
    """
    document = await document_service.get_document(
        session=session,
        document_id=document_id,
        user_id=current_user.id,
    )
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )

    if not document.translation:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Document translation is not yet completed",
        )

    return _build_translation_response(document.translation, language)


@router.get("/{document_id}/status", response_model=DocumentStatusResponse)
async def get_document_status(
    document_id: str,
    current_user: CurrentUser,
    session: AsyncSessionDep,
) -> DocumentStatusResponse:
    """
    Lightweight polling endpoint for document processing status.
    """
    document = await document_service.get_document(
        session=session,
        document_id=document_id,
        user_id=current_user.id,
    )
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )

    return DocumentStatusResponse(
        id=str(document.id),
        status=document.status,
        error_message=document.error_message,
        page_count=document.page_count,
    )


@router.post(
    "/{document_id}/retry",
    response_model=DocumentStatusResponse,
    status_code=status.HTTP_202_ACCEPTED,
    responses={
        status.HTTP_404_NOT_FOUND: {"description": "Document not found"},
        status.HTTP_409_CONFLICT: {"description": "Document is not in failed state"},
        status.HTTP_410_GONE: {"description": "Document is past its retention period"},
        status.HTTP_429_TOO_MANY_REQUESTS: {
            "description": "Maximum retry limit reached"
        },
    },
)
async def retry_document_processing(
    document_id: str,
    current_user: CurrentUser,
    session: AsyncSessionDep,
    language: RequestLanguage,
) -> DocumentStatusResponse:
    """Re-queue a FAILED document for processing. Maximum 3 user retries."""
    document = await document_service.get_document(
        session=session, document_id=document_id, user_id=current_user.id
    )
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Document not found"
        )
    if document.status != DocumentStatus.FAILED.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only failed documents can be retried",
        )
    if datetime.now(timezone.utc) >= get_document_expiry(document.created_at):
        raise HTTPException(
            status_code=status.HTTP_410_GONE,
            detail=(
                "This document has passed its retention period and is about to be "
                "deleted automatically. Please upload it again."
            ),
        )
    if document.processing_attempt >= MAX_USER_RETRIES:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Maximum retry limit ({MAX_USER_RETRIES}) reached",
        )

    # Commit status transition BEFORE dispatching the task so the worker never
    # reads a document that is still in FAILED state due to a Redis-vs-Postgres
    # race (a fast broker can pick up the task before the commit lands).
    document.status = DocumentStatus.UPLOADED.value
    document.error_message = None
    document.processing_attempt += 1
    await session.commit()

    task = process_document_task.delay(str(document.id), language)
    # Store task ID best-effort; failure here does not affect processing.
    try:
        document.celery_task_id = task.id
        await session.commit()
    except Exception:
        logger.warning(
            "Failed to persist celery_task_id for document %s",
            document.id,
            exc_info=True,
        )

    return DocumentStatusResponse(
        id=str(document.id),
        status=document.status,
        error_message=document.error_message,
        page_count=document.page_count,
    )
