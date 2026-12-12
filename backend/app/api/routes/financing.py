"""Financing eligibility API endpoints.

Provides endpoints for financing eligibility assessments,
including saving, sharing, listing, and deleting.
"""

import uuid

from fastapi import APIRouter, Depends, status
from sqlmodel import Session

from app.api.deps import (
    CurrentUser,
    get_db,
    public_share_headers,
    share_view_rate_limit,
)
from app.schemas.financing import (
    FinancingAssessmentCreate,
    FinancingAssessmentListResponse,
    FinancingAssessmentPublicResponse,
    FinancingAssessmentResponse,
    FinancingAssessmentSummary,
)
from app.schemas.share_link import ShareLinkResponse
from app.services import financing_service, share_link_service

router = APIRouter(prefix="/financing", tags=["financing"])


@router.get(
    "/eligibility/share/{share_id}",
    dependencies=[Depends(share_view_rate_limit), Depends(public_share_headers)],
    response_model=FinancingAssessmentPublicResponse,
)
async def get_shared_assessment(
    share_id: str,
    session: Session = Depends(get_db),
) -> FinancingAssessmentPublicResponse:
    """
    Get a shared financing assessment by share_id.

    No authentication required. Returns the overall score, likelihood and a
    coarse max-loan band only. 404 once the owner stops sharing.
    """
    assessment = financing_service.get_by_share_id(session, share_id)
    return FinancingAssessmentPublicResponse.from_model(assessment)


@router.post(
    "/eligibility",
    response_model=FinancingAssessmentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def save_assessment(
    request: FinancingAssessmentCreate,
    current_user: CurrentUser,
    session: Session = Depends(get_db),
) -> FinancingAssessmentResponse:
    """
    Assess financing eligibility and save the result.

    Requires authentication.
    """
    assessment = financing_service.save_assessment(
        session=session,
        user_id=current_user.id,
        inputs=request,
    )
    return FinancingAssessmentResponse.model_validate(assessment)


@router.get("/eligibility", response_model=FinancingAssessmentListResponse)
async def list_assessments(
    current_user: CurrentUser,
    session: Session = Depends(get_db),
) -> FinancingAssessmentListResponse:
    """
    Get all saved financing assessments for the current user.

    Requires authentication.
    """
    assessments = financing_service.list_user_assessments(session, current_user.id)
    summaries = [FinancingAssessmentSummary.model_validate(a) for a in assessments]
    return FinancingAssessmentListResponse(
        data=summaries,
        count=len(summaries),
    )


@router.get("/eligibility/{assessment_id}", response_model=FinancingAssessmentResponse)
async def get_assessment(
    assessment_id: uuid.UUID,
    current_user: CurrentUser,
    session: Session = Depends(get_db),
) -> FinancingAssessmentResponse:
    """
    Get a specific saved financing assessment by ID.

    Requires authentication and ownership.
    """
    assessment = financing_service.get_assessment(
        session, assessment_id, current_user.id
    )
    return FinancingAssessmentResponse.model_validate(assessment)


@router.delete(
    "/eligibility/{assessment_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_assessment(
    assessment_id: uuid.UUID,
    current_user: CurrentUser,
    session: Session = Depends(get_db),
) -> None:
    """
    Delete a saved financing assessment.

    Requires authentication and ownership.
    """
    financing_service.delete_assessment(session, assessment_id, current_user.id)


@router.post("/eligibility/{assessment_id}/share", response_model=ShareLinkResponse)
async def share_assessment(
    assessment_id: uuid.UUID,
    current_user: CurrentUser,
    session: Session = Depends(get_db),
) -> ShareLinkResponse:
    """
    Create a public share link for a saved assessment (idempotent).

    Requires authentication and ownership.
    """
    assessment = financing_service.get_assessment(
        session, assessment_id, current_user.id
    )
    return ShareLinkResponse(
        share_id=share_link_service.enable_share(session, assessment)
    )


@router.delete(
    "/eligibility/{assessment_id}/share",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def unshare_assessment(
    assessment_id: uuid.UUID,
    current_user: CurrentUser,
    session: Session = Depends(get_db),
) -> None:
    """
    Revoke the share link of a saved assessment.

    Requires authentication and ownership.
    """
    assessment = financing_service.get_assessment(
        session, assessment_id, current_user.id
    )
    share_link_service.disable_share(session, assessment)
