"""Contract explainer API endpoints."""

import logging
import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from starlette.concurrency import run_in_threadpool

from app.api.deps import (
    CurrentUser,
    RequestLanguage,
    SessionDep,
    require_csrf_header,
    share_view_rate_limit,
)
from app.models.contract import ContractAnalysis
from app.schemas.contract import (
    ClauseExplanation,
    ContractAnalysisListItem,
    ContractAnalysisListResponse,
    ContractAnalysisResponse,
    ContractSharedPreviewResponse,
    ContractTextRequest,
    NotaryQuestion,
)
from app.services import contract_service, rate_limit_service
from app.services.ai_language import normalize_language
from app.services.document_service import validate_pdf_bytes
from app.services.entitlements import has_paid_access

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/contracts", tags=["contracts"])

# Max upload size: 20 MB
_MAX_FILE_SIZE = 20 * 1024 * 1024

# Max pasted text: ~500 KB of characters (well within any model context window)
_MAX_TEXT_CHARS = 500_000

# Free tier sees only the first N clauses
_FREE_TIER_LIMIT = contract_service.FREE_TIER_CLAUSE_LIMIT


def _is_premium(user: CurrentUser) -> bool:  # type: ignore[valid-type]
    return has_paid_access(user)


def _enforce_rate_limit(user_id: str) -> None:
    """Consume one rate-limit slot; raise 429 if the hourly cap is already reached."""
    limit_info = rate_limit_service.record_contract_analysis(user_id)
    if limit_info.is_locked:
        retry_after = rate_limit_service.retry_after_seconds(
            limit_info, rate_limit_service.CONTRACT_ANALYSIS_HOURLY_LOCKOUT
        )
        logger.warning("Contract analysis hourly limit exceeded for user %s", user_id)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Analysis limit reached. You can run up to {rate_limit_service.CONTRACT_ANALYSIS_HOURLY_MAX} contract analyses per hour.",
            headers={"Retry-After": str(retry_after)},
        )


_ANALYSIS_UNAVAILABLE_DETAIL = {
    "code": "analysis_unavailable",
    "message": (
        "The contract analysis service is unavailable right now. Nothing was "
        "saved. Please try again in a few minutes."
    ),
}
_ANALYSIS_EMPTY_DETAIL = {
    "code": "analysis_empty",
    "message": (
        "We couldn't find any clauses to explain. Nothing was saved. Check that "
        "this is the text of a German purchase contract and try again."
    ),
}
_NO_TEXT_FOUND_DETAIL = {
    "code": "no_text_found",
    "message": (
        "We couldn't read any text in this PDF. Nothing was saved. If it is a "
        "scan, paste the contract text instead."
    ),
}


def _analysis_failed(
    exc: contract_service.ContractAnalysisFailedError, user_id: str
) -> HTTPException:
    """Map a failed analysis to a user-safe HTTP error; nothing was saved.

    The provider's own error text is never returned (it is logged where it
    happens). When the AI never answered (outage, missing key, no text to
    send), the hourly slot is given back. When the AI did answer but found no
    clauses, the slot is kept: that call was billed, and refunding it would
    allow unlimited retries with text that is not a contract.
    """
    if isinstance(exc, contract_service.ContractTextNotFoundError):
        rate_limit_service.release_contract_analysis(user_id)
        return HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=_NO_TEXT_FOUND_DETAIL,
        )
    if isinstance(exc, contract_service.ContractAnalysisEmptyError):
        return HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=_ANALYSIS_EMPTY_DETAIL,
        )
    rate_limit_service.release_contract_analysis(user_id)
    return HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail=_ANALYSIS_UNAVAILABLE_DETAIL,
    )


def _build_response(
    record: ContractAnalysis,
    is_premium: bool,
) -> ContractAnalysisResponse:
    """Build ContractAnalysisResponse, applying free-tier clause truncation."""
    all_clauses = record.analyzed_clauses or []
    all_checklist = record.notary_checklist or []

    def _to_clause(c: dict) -> ClauseExplanation | None:
        try:
            return ClauseExplanation.model_validate(c)
        except Exception:
            return None

    def _to_question(q: dict) -> NotaryQuestion | None:
        try:
            return NotaryQuestion.model_validate(q)
        except Exception:
            return None

    parsed_clauses = [c for c in (_to_clause(x) for x in all_clauses) if c]
    parsed_checklist = [q for q in (_to_question(x) for x in all_checklist) if q]

    if is_premium:
        visible_clauses = parsed_clauses
        visible_checklist = parsed_checklist
        is_truncated = False
    else:
        visible_clauses = parsed_clauses[:_FREE_TIER_LIMIT]
        visible_checklist = []
        is_truncated = len(parsed_clauses) > _FREE_TIER_LIMIT

    return ContractAnalysisResponse(
        id=record.id,
        filename=record.filename,
        share_id=record.share_id,
        summary=record.summary,
        analyzed_clauses=visible_clauses,
        notary_checklist=visible_checklist,
        overall_risk_assessment=record.overall_risk_assessment,
        overall_risk_explanation=record.overall_risk_explanation
        if is_premium
        else None,
        purchase_price=record.purchase_price,
        clause_count=len(all_clauses),
        is_truncated=is_truncated,
        language=normalize_language(record.language),
        created_at=record.created_at,
    )


# ---------------------------------------------------------------------------
# Public endpoints (no auth)
# ---------------------------------------------------------------------------


@router.get(
    "/shared/{share_id}",
    dependencies=[Depends(share_view_rate_limit)],
)
def get_shared_analysis(
    share_id: str,
    session: SessionDep,
) -> ContractSharedPreviewResponse:
    """Retrieve a shared contract analysis by share_id (no auth required).

    Returns a limited preview with at most 3 clauses and an upgrade CTA.
    Full analysis requires an authenticated premium subscription.
    """
    try:
        record = contract_service.get_analysis_by_share_id(session, share_id)
    except contract_service.ContractAnalysisNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Shared analysis not found",
        )
    full = _build_response(record, is_premium=True)
    return ContractSharedPreviewResponse.from_full_response(full)


# ---------------------------------------------------------------------------
# Auth-required endpoints
# ---------------------------------------------------------------------------


@router.post(
    "/analyze",
    status_code=status.HTTP_201_CREATED,
    response_model=ContractAnalysisResponse,
    dependencies=[Depends(require_csrf_header)],
)
async def analyze_contract(
    current_user: CurrentUser,
    session: SessionDep,
    language: RequestLanguage,
    file: UploadFile = File(...),
) -> ContractAnalysisResponse:
    """Upload a PDF Kaufvertrag and receive an AI clause-by-clause analysis.

    Premium users see all clauses. Free users see the first 3 only.

    **Rate limits:**
    - 5 analyses per hour per user
    """
    await run_in_threadpool(_enforce_rate_limit, str(current_user.id))

    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF files are accepted",
        )

    file_bytes = await file.read(_MAX_FILE_SIZE + 1)
    if len(file_bytes) > _MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File size must not exceed 20 MB",
        )

    try:
        validate_pdf_bytes(file_bytes)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

    try:
        record = await contract_service.analyze_contract_pdf(
            session=session,
            user_id=current_user.id,
            file_bytes=file_bytes,
            language=language,
        )
    except contract_service.ContractAnalysisFailedError as exc:
        raise _analysis_failed(exc, str(current_user.id)) from None

    return _build_response(record, is_premium=_is_premium(current_user))


@router.post(
    "/analyze-text",
    status_code=status.HTTP_201_CREATED,
    response_model=ContractAnalysisResponse,
)
async def analyze_contract_text(
    current_user: CurrentUser,
    session: SessionDep,
    language: RequestLanguage,
    body: ContractTextRequest,
) -> ContractAnalysisResponse:
    """Analyze pasted contract text and receive an AI clause-by-clause analysis.

    Accepts raw German Kaufvertrag text instead of a PDF upload.

    **Rate limits:**
    - 5 analyses per hour per user (shared with PDF upload limit)
    """
    if not body.text.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Contract text must not be empty",
        )

    if len(body.text) > _MAX_TEXT_CHARS:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Contract text must not exceed {_MAX_TEXT_CHARS:,} characters",
        )

    await run_in_threadpool(_enforce_rate_limit, str(current_user.id))

    try:
        record = await contract_service.analyze_contract_text(
            session=session,
            user_id=current_user.id,
            text=body.text,
            language=language,
        )
    except contract_service.ContractAnalysisFailedError as exc:
        raise _analysis_failed(exc, str(current_user.id)) from None

    return _build_response(record, is_premium=_is_premium(current_user))


@router.get("/", response_model=ContractAnalysisListResponse)
def list_contract_analyses(
    current_user: CurrentUser,
    session: SessionDep,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=50)] = 20,
) -> ContractAnalysisListResponse:
    """List all contract analyses for the current user."""
    records, total = contract_service.list_analyses(
        session, current_user.id, page=page, page_size=page_size
    )
    all_clauses_counts = [len(r.analyzed_clauses or []) for r in records]
    data = [
        ContractAnalysisListItem(
            id=r.id,
            filename=r.filename,
            share_id=r.share_id,
            overall_risk_assessment=r.overall_risk_assessment,
            clause_count=count,
            language=normalize_language(r.language),
            created_at=r.created_at,
        )
        for r, count in zip(records, all_clauses_counts, strict=True)
    ]
    return ContractAnalysisListResponse(
        data=data, total=total, page=page, page_size=page_size
    )


@router.get("/{analysis_id}", response_model=ContractAnalysisResponse)
def get_contract_analysis(
    analysis_id: uuid.UUID,
    current_user: CurrentUser,
    session: SessionDep,
) -> ContractAnalysisResponse:
    """Get a specific contract analysis owned by the current user."""
    try:
        record = contract_service.get_analysis_by_id(
            session, analysis_id, current_user.id
        )
    except contract_service.ContractAnalysisNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Analysis {analysis_id} not found",
        )

    return _build_response(record, is_premium=_is_premium(current_user))


@router.delete("/{analysis_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_contract_analysis(
    analysis_id: uuid.UUID,
    current_user: CurrentUser,
    session: SessionDep,
) -> None:
    """Delete a contract analysis owned by the current user.

    Its public share link stops working. Returns 404 for analyses that do not
    exist or belong to someone else, so existence is never revealed.
    """
    try:
        contract_service.delete_analysis(session, analysis_id, current_user.id)
    except contract_service.ContractAnalysisNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Analysis {analysis_id} not found",
        ) from None


@router.post(
    "/{analysis_id}/reanalyze",
    response_model=ContractAnalysisResponse,
    responses={
        status.HTTP_404_NOT_FOUND: {"description": "Analysis not found"},
        status.HTTP_429_TOO_MANY_REQUESTS: {"description": "Hourly limit reached"},
        status.HTTP_503_SERVICE_UNAVAILABLE: {
            "description": "The AI did not answer; the analysis is unchanged"
        },
    },
)
async def reanalyze_contract_analysis(
    analysis_id: uuid.UUID,
    current_user: CurrentUser,
    session: SessionDep,
    language: RequestLanguage,
) -> ContractAnalysisResponse:
    """Write a saved analysis again in the request language and replace it.

    For an analysis written in another language than the reader's (e.g. an
    English analysis read in the German app). An analysis already in the
    request language is returned unchanged, without an AI call. Otherwise it
    counts against the same hourly limit as a new analysis.

    **Rate limits:**
    - 5 analyses per hour per user (shared with new analyses)
    """
    try:
        record = await run_in_threadpool(
            contract_service.get_analysis_by_id, session, analysis_id, current_user.id
        )
    except contract_service.ContractAnalysisNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Analysis {analysis_id} not found",
        ) from None

    if normalize_language(record.language) != language:
        await run_in_threadpool(_enforce_rate_limit, str(current_user.id))
        try:
            record = await contract_service.reanalyze_contract(
                session, record, language
            )
        except contract_service.ContractAnalysisFailedError as exc:
            raise _analysis_failed(exc, str(current_user.id)) from None

    return _build_response(record, is_premium=_is_premium(current_user))


@router.post(
    "/{analysis_id}/share",
    response_model=ContractAnalysisResponse,
)
def share_contract_analysis(
    analysis_id: uuid.UUID,
    current_user: CurrentUser,
    session: SessionDep,
) -> ContractAnalysisResponse:
    """Generate a shareable link for a contract analysis."""
    try:
        record = contract_service.generate_share_id(
            session, analysis_id, current_user.id
        )
    except contract_service.ContractAnalysisNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Analysis {analysis_id} not found",
        )

    return _build_response(record, is_premium=_is_premium(current_user))
