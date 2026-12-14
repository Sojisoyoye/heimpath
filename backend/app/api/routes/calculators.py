"""Calculator API endpoints.

Provides endpoints for hidden cost calculations and ROI analysis,
including saving, sharing, and comparing scenarios.
"""

import asyncio
import uuid
from typing import Annotated, Any, Literal

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from sqlmodel import Session

from app.api.deps import (
    CurrentUser,
    OptionalCurrentUserOr401,
    RequestLanguage,
    SessionDep,
    public_share_headers,
    require_csrf_header,
    share_view_rate_limit,
)
from app.models.notification import NotificationType
from app.models.property_evaluation import PropertyEvaluation
from app.schemas.calculator import (
    HiddenCostCalculationCreate,
    HiddenCostCalculationListResponse,
    HiddenCostCalculationPublicResponse,
    HiddenCostCalculationResponse,
    HiddenCostCalculationSummary,
    StateComparisonResponse,
    StateRatesResponse,
)
from app.schemas.listing_import import ListingExtraction, ListingImportTextRequest
from app.schemas.mietpreisbremse import RentCeilingCheckResponse
from app.schemas.ownership_comparison import (
    OwnershipComparisonListResponse,
    OwnershipComparisonPublicResponse,
    OwnershipComparisonRequest,
    OwnershipComparisonResponse,
    OwnershipComparisonSavedResponse,
    OwnershipComparisonSummary,
)
from app.schemas.property_evaluation import (
    PropertyEvaluationCalculateRequest,
    PropertyEvaluationCalculateResponse,
    PropertyEvaluationCreate,
    PropertyEvaluationListResponse,
    PropertyEvaluationPublicResponse,
    PropertyEvaluationResponse,
    PropertyEvaluationSummary,
)
from app.schemas.roi import (
    ROICalculationCreate,
    ROICalculationListResponse,
    ROICalculationResponse,
    ROICalculationSummary,
    ROICompareRequest,
    ROICompareResponse,
    ROICompareResultItem,
)
from app.schemas.share_link import ShareLinkResponse
from app.services import (
    calculator_service,
    listing_import_service,
    mietpreisbremse_service,
    notification_service,
    ownership_comparison_service,
    property_evaluation_service,
    rate_limit_service,
    roi_service,
    share_link_service,
)
from app.services.document_service import validate_pdf_bytes
from app.services.entitlements import has_paid_access, saved_evaluation_limit
from app.services.notification_i18n import notification_copy

router = APIRouter(prefix="/calculators", tags=["calculators"])


@router.get("/state-rates", response_model=StateRatesResponse)
async def get_state_rates() -> StateRatesResponse:
    """
    Get all German state transfer tax rates and cost defaults.

    No authentication required.
    """
    return StateRatesResponse(
        data=calculator_service.get_state_rates(),
        cost_defaults=calculator_service.COST_DEFAULTS,
    )


@router.get("/hidden-costs/compare", response_model=StateComparisonResponse)
async def compare_states(
    price: float = Query(..., gt=0, description="Property price in EUR"),
    include_agent: bool = Query(True, description="Include agent commission"),
) -> StateComparisonResponse:
    """
    Compare hidden costs across all 16 German states for a given price.

    No authentication required.
    """
    items = calculator_service.compare_states(price, include_agent)
    return StateComparisonResponse(
        property_price=price,
        include_agent=include_agent,
        data=items,
    )


@router.get(
    "/hidden-costs/share/{share_id}",
    dependencies=[Depends(share_view_rate_limit), Depends(public_share_headers)],
    response_model=HiddenCostCalculationPublicResponse,
)
async def get_shared_calculation(
    share_id: str,
    session: SessionDep,
) -> HiddenCostCalculationPublicResponse:
    """
    Get a shared calculation by share_id.

    No authentication required. 404 once the owner stops sharing.
    """
    calculation = calculator_service.get_by_share_id(session, share_id)
    return HiddenCostCalculationPublicResponse.model_validate(calculation)


@router.post(
    "/hidden-costs",
    response_model=HiddenCostCalculationResponse,
    status_code=status.HTTP_201_CREATED,
)
async def save_calculation(
    request: HiddenCostCalculationCreate,
    current_user: CurrentUser,
    session: SessionDep,
) -> HiddenCostCalculationResponse:
    """
    Calculate and save a hidden cost calculation.

    Requires authentication.
    """
    calculation = calculator_service.save_calculation(
        session=session,
        user_id=current_user.id,
        inputs=request,
    )

    notification_service.create_notification(
        session,
        user_id=current_user.id,
        type=NotificationType.CALCULATION_SAVED,
        action_url=f"/calculators?tab=costs&saved={calculation.id}",
        **notification_copy("hidden_costs_saved", state_code=request.state_code),
    )

    return HiddenCostCalculationResponse.model_validate(calculation)


@router.get("/hidden-costs", response_model=HiddenCostCalculationListResponse)
async def list_calculations(
    current_user: CurrentUser,
    session: SessionDep,
) -> HiddenCostCalculationListResponse:
    """
    Get all saved calculations for the current user.

    Requires authentication.
    """
    calculations = calculator_service.list_user_calculations(session, current_user.id)
    summaries = [
        HiddenCostCalculationSummary.model_validate(calc) for calc in calculations
    ]
    return HiddenCostCalculationListResponse(
        data=summaries,
        count=len(summaries),
    )


@router.get("/hidden-costs/{calc_id}", response_model=HiddenCostCalculationResponse)
async def get_calculation(
    calc_id: uuid.UUID,
    current_user: CurrentUser,
    session: SessionDep,
) -> HiddenCostCalculationResponse:
    """
    Get a specific saved calculation by ID.

    Requires authentication and ownership.
    """
    calculation = calculator_service.get_calculation(session, calc_id, current_user.id)
    return HiddenCostCalculationResponse.model_validate(calculation)


@router.delete(
    "/hidden-costs/{calc_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_calculation(
    calc_id: uuid.UUID,
    current_user: CurrentUser,
    session: SessionDep,
) -> None:
    """
    Delete a saved calculation.

    Requires authentication and ownership.
    """
    calculator_service.delete_calculation(session, calc_id, current_user.id)


@router.post("/hidden-costs/{calc_id}/share", response_model=ShareLinkResponse)
async def share_calculation(
    calc_id: uuid.UUID,
    current_user: CurrentUser,
    session: SessionDep,
) -> ShareLinkResponse:
    """
    Create a public share link for a saved calculation (idempotent).

    Requires authentication and ownership.
    """
    calculation = calculator_service.get_calculation(session, calc_id, current_user.id)
    return ShareLinkResponse(
        share_id=share_link_service.enable_share(session, calculation)
    )


@router.delete(
    "/hidden-costs/{calc_id}/share",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def unshare_calculation(
    calc_id: uuid.UUID,
    current_user: CurrentUser,
    session: SessionDep,
) -> None:
    """
    Revoke the share link of a saved calculation.

    Requires authentication and ownership.
    """
    calculation = calculator_service.get_calculation(session, calc_id, current_user.id)
    share_link_service.disable_share(session, calculation)


# ---------------------------------------------------------------------------
# ROI Calculator endpoints
# ---------------------------------------------------------------------------


@router.post("/roi/compare", response_model=ROICompareResponse)
async def compare_roi_scenarios(
    request: ROICompareRequest,
) -> ROICompareResponse:
    """
    Compare 2-4 simple ROI scenarios side by side.

    No authentication required. Pure calculation, no persistence. A simple
    public projection (gross yield, cashflow, appreciation): not the
    multi-year evaluation model with tax, equity and sale, which is part of
    the HeimPath Pass (POST /property-evaluations/calculate).
    """
    results = roi_service.compare_scenarios(request.scenarios)
    items = [ROICompareResultItem(**r) for r in results]
    return ROICompareResponse(scenarios=items)


@router.post(
    "/roi",
    response_model=ROICalculationResponse,
    status_code=status.HTTP_201_CREATED,
)
async def save_roi_calculation(
    request: ROICalculationCreate,
    current_user: CurrentUser,
    session: SessionDep,
) -> ROICalculationResponse:
    """
    Calculate and save an ROI analysis.

    Requires authentication.
    """
    calculation = roi_service.save_calculation(
        session=session,
        user_id=current_user.id,
        inputs=request,
    )

    notification_service.create_notification(
        session,
        user_id=current_user.id,
        type=NotificationType.CALCULATION_SAVED,
        action_url=f"/calculators?tab=roi&saved={calculation.id}",
        **notification_copy("roi_saved"),
    )

    return ROICalculationResponse.model_validate(calculation)


@router.get("/roi", response_model=ROICalculationListResponse)
async def list_roi_calculations(
    current_user: CurrentUser,
    session: SessionDep,
) -> ROICalculationListResponse:
    """
    Get all saved ROI calculations for the current user.

    Requires authentication.
    """
    calculations = roi_service.list_user_calculations(session, current_user.id)
    summaries = [ROICalculationSummary.model_validate(calc) for calc in calculations]
    return ROICalculationListResponse(
        data=summaries,
        count=len(summaries),
    )


@router.get("/roi/{calc_id}", response_model=ROICalculationResponse)
async def get_roi_calculation(
    calc_id: uuid.UUID,
    current_user: CurrentUser,
    session: SessionDep,
) -> ROICalculationResponse:
    """
    Get a specific saved ROI calculation by ID.

    Requires authentication and ownership.
    """
    calculation = roi_service.get_calculation(session, calc_id, current_user.id)
    return ROICalculationResponse.model_validate(calculation)


@router.delete(
    "/roi/{calc_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_roi_calculation(
    calc_id: uuid.UUID,
    current_user: CurrentUser,
    session: SessionDep,
) -> None:
    """
    Delete a saved ROI calculation.

    Requires authentication and ownership.
    """
    roi_service.delete_calculation(session, calc_id, current_user.id)


# ---------------------------------------------------------------------------
# Property Evaluation endpoints
# ---------------------------------------------------------------------------


def _evaluation_for(
    user: Any, evaluation: PropertyEvaluation
) -> PropertyEvaluationResponse:
    """Saved evaluation as the user may see it (free part without a pass)."""
    response = PropertyEvaluationResponse.model_validate(evaluation)
    if has_paid_access(user):
        return response
    return response.model_copy(
        update={
            "results": property_evaluation_service.limit_results_dict_to_free(
                response.results
            ),
        }
    )


def _summaries_for(
    session: Session, user: Any, evaluations: list[PropertyEvaluation]
) -> list[PropertyEvaluationSummary]:
    """List rows as the user may see them (top red flag only without a pass)."""
    figures = property_evaluation_service.summarize_evaluations(
        session, evaluations, full=has_paid_access(user)
    )
    return [
        PropertyEvaluationSummary.model_validate(ev).model_copy(update=update)
        for ev, update in zip(evaluations, figures, strict=True)
    ]


@router.get(
    "/property-evaluations/share/{share_id}",
    dependencies=[Depends(share_view_rate_limit), Depends(public_share_headers)],
    response_model=PropertyEvaluationPublicResponse,
)
async def get_shared_property_evaluation(
    share_id: str,
    session: SessionDep,
) -> PropertyEvaluationPublicResponse:
    """
    Get the public view of a shared property evaluation by share_id.

    No authentication required. Property-level figures only (no address, tax
    or after-tax results). 404 once the owner stops sharing.
    """
    evaluation = property_evaluation_service.get_by_share_id(session, share_id)
    return PropertyEvaluationPublicResponse.from_model(evaluation)


@router.get(
    "/property-evaluations/step/{step_id}",
    response_model=PropertyEvaluationListResponse,
)
async def list_step_property_evaluations(
    step_id: uuid.UUID,
    current_user: CurrentUser,
    session: SessionDep,
) -> PropertyEvaluationListResponse:
    """
    Get all property evaluations for a journey step.

    Requires authentication.
    """
    evaluations = property_evaluation_service.list_step_evaluations(
        session, step_id, current_user.id
    )
    # Old rows may be recomputed (CPU work): keep it off the event loop.
    summaries = await asyncio.to_thread(
        _summaries_for, session, current_user, evaluations
    )
    return PropertyEvaluationListResponse(data=summaries, count=len(summaries))


@router.post(
    "/property-evaluations/calculate",
    response_model=PropertyEvaluationCalculateResponse,
)
async def calculate_property_evaluation(
    request: PropertyEvaluationCalculateRequest,
    current_user: OptionalCurrentUserOr401 = None,
) -> PropertyEvaluationCalculateResponse:
    """
    Run property evaluation calculation without saving.

    No authentication required. Without a pass (or anonymously) only the free
    part is returned: monthly cashflow, cash needed, yields and the top red
    flag (``full_report`` false). The multi-year model and all red flags need
    the HeimPath Pass. An invalid or expired token answers 401 (refresh it),
    never the free part.
    """
    if request.purchase_price <= 0 or request.square_meters <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="purchase_price and square_meters must be positive",
        )
    result = property_evaluation_service.calculate_from_request(request)
    full = current_user is not None and has_paid_access(current_user)
    hidden = 0 if full else property_evaluation_service.limit_to_free(result)
    response = PropertyEvaluationCalculateResponse.model_validate(
        result, from_attributes=True
    )
    return response.model_copy(update={"full_report": full, "hidden_red_flags": hidden})


MAX_EXPOSE_PDF_BYTES = 10 * 1024 * 1024


def _require_pass_for_import(user: CurrentUser) -> None:  # type: ignore[valid-type]
    """AI listing import is part of in-app data entry, which needs a pass (#312)."""
    if not has_paid_access(user):
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail={
                "code": "pass_required",
                "message": "Importing listings needs a HeimPath pass.",
            },
        )


def _enforce_listing_import_rate_limit(user_id: str) -> None:
    """Consume one listing-import slot; 429 when the hourly cap is reached."""
    info = rate_limit_service.record_listing_import(user_id)
    if info.is_locked:
        retry_after = rate_limit_service.retry_after_seconds(
            info, rate_limit_service.LISTING_IMPORT_HOURLY_LOCKOUT
        )
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=(
                "Import limit reached. You can import up to "
                f"{rate_limit_service.LISTING_IMPORT_HOURLY_MAX} listings per hour."
            ),
            headers={"Retry-After": str(retry_after)},
        )


async def _run_listing_import(coro) -> ListingExtraction:  # noqa: ANN001
    """Map service errors to HTTP responses."""
    try:
        return await coro
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc
    except listing_import_service.ListingImportUnavailableError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc


@router.post(
    "/property-evaluations/import/text",
    response_model=ListingExtraction,
)
async def import_listing_from_text(
    request: ListingImportTextRequest,
    current_user: CurrentUser,
    language: RequestLanguage,
) -> ListingExtraction:
    """
    Extract evaluation inputs from pasted listing text.

    The user pastes the listing themselves; HeimPath does not fetch portal
    pages. Text is processed in memory and not stored. Requires a pass.
    """
    _require_pass_for_import(current_user)
    _enforce_listing_import_rate_limit(str(current_user.id))
    return await _run_listing_import(
        listing_import_service.extract_listing(request.text, language)
    )


@router.post(
    "/property-evaluations/import/pdf",
    response_model=ListingExtraction,
    dependencies=[Depends(require_csrf_header)],
)
async def import_listing_from_pdf(
    current_user: CurrentUser,
    language: RequestLanguage,
    file: UploadFile = File(..., description="Exposé PDF (max 10 MB)"),
) -> ListingExtraction:
    """
    Extract evaluation inputs from an uploaded exposé PDF.

    The file is read in memory and discarded; it is not stored.
    Requires authentication and a pass.
    """
    _require_pass_for_import(current_user)
    content = await file.read(MAX_EXPOSE_PDF_BYTES + 1)
    if len(content) > MAX_EXPOSE_PDF_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="The PDF is larger than 10 MB.",
        )
    try:
        validate_pdf_bytes(content)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc
    _enforce_listing_import_rate_limit(str(current_user.id))
    return await _run_listing_import(
        listing_import_service.extract_listing_from_pdf(content, language)
    )


@router.post(
    "/property-evaluations",
    response_model=PropertyEvaluationResponse,
    status_code=status.HTTP_201_CREATED,
)
async def save_property_evaluation(
    request: PropertyEvaluationCreate,
    current_user: CurrentUser,
    session: SessionDep,
) -> PropertyEvaluationResponse:
    """
    Calculate and save a property evaluation.

    Requires authentication. Free accounts can keep FREE_SAVED_EVALUATION_LIMIT
    saved evaluations (0 by default: saving needs a pass); passes are unlimited.
    Returns 402 with ``code="pass_required"`` (no free allowance) or
    ``code="evaluation_limit_reached"`` when a free allowance is used up.
    """
    limit = saved_evaluation_limit(current_user)
    if limit is not None:
        saved = property_evaluation_service.count_user_evaluations(
            session, current_user.id
        )
        if saved >= limit:
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail={
                    # Same code as every other pass feature when saving is
                    # pass-only; the limit code only for a free allowance.
                    "code": "pass_required"
                    if limit == 0
                    else "evaluation_limit_reached",
                    "limit": limit,
                    "message": (
                        "Saving evaluations needs a HeimPath pass. "
                        "You can still run the calculator for free."
                        if limit == 0
                        else f"Free accounts can save up to {limit} properties. "
                        "Get the HeimPath Pass to save more, or delete one."
                    ),
                },
            )

    evaluation = property_evaluation_service.save_evaluation(
        session=session,
        user_id=current_user.id,
        data=request,
    )

    notification_service.create_notification(
        session,
        user_id=current_user.id,
        type=NotificationType.CALCULATION_SAVED,
        action_url=f"/evaluate?evaluation={evaluation.id}",
        **notification_copy("evaluation_saved"),
    )

    return _evaluation_for(current_user, evaluation)


@router.get(
    "/property-evaluations",
    response_model=PropertyEvaluationListResponse,
)
async def list_property_evaluations(
    current_user: CurrentUser,
    session: SessionDep,
) -> PropertyEvaluationListResponse:
    """
    Get all saved property evaluations for the current user.

    Requires authentication. Each row carries cash needed and red-flag counts;
    without a pass the counts cover the top red flag only (free tier).
    """
    evaluations = property_evaluation_service.list_user_evaluations(
        session,
        current_user.id,
    )
    # Old rows may be recomputed (CPU work): keep it off the event loop.
    summaries = await asyncio.to_thread(
        _summaries_for, session, current_user, evaluations
    )
    limit = saved_evaluation_limit(current_user)
    remaining = None if limit is None else max(0, limit - len(summaries))
    return PropertyEvaluationListResponse(
        data=summaries, count=len(summaries), limit=limit, remaining=remaining
    )


@router.get(
    "/property-evaluations/{eval_id}",
    response_model=PropertyEvaluationResponse,
)
async def get_property_evaluation(
    eval_id: uuid.UUID,
    current_user: CurrentUser,
    session: SessionDep,
) -> PropertyEvaluationResponse:
    """
    Get a specific saved property evaluation by ID.

    Requires authentication and ownership. Without a pass only the free part
    of the stored results is returned.
    """
    evaluation = property_evaluation_service.get_evaluation(
        session,
        eval_id,
        current_user.id,
    )
    return _evaluation_for(current_user, evaluation)


@router.post("/property-evaluations/{eval_id}/share", response_model=ShareLinkResponse)
async def share_property_evaluation(
    eval_id: uuid.UUID,
    current_user: CurrentUser,
    session: SessionDep,
) -> ShareLinkResponse:
    """
    Create a public share link for a saved property evaluation (idempotent).

    Requires authentication and ownership.
    """
    evaluation = property_evaluation_service.get_evaluation(
        session, eval_id, current_user.id
    )
    if not has_paid_access(current_user):
        # Sharing an evaluation is a pass feature; revoking stays open so a
        # link made while the pass was active can always be taken down.
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail={
                "code": "pass_required",
                "message": "Sharing evaluations needs the HeimPath Pass.",
            },
        )
    return ShareLinkResponse(
        share_id=share_link_service.enable_share(session, evaluation)
    )


@router.delete(
    "/property-evaluations/{eval_id}/share",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def unshare_property_evaluation(
    eval_id: uuid.UUID,
    current_user: CurrentUser,
    session: SessionDep,
) -> None:
    """
    Revoke the share link of a saved property evaluation.

    Requires authentication and ownership.
    """
    evaluation = property_evaluation_service.get_evaluation(
        session, eval_id, current_user.id
    )
    share_link_service.disable_share(session, evaluation)


@router.delete(
    "/property-evaluations/{eval_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_property_evaluation(
    eval_id: uuid.UUID,
    current_user: CurrentUser,
    session: SessionDep,
) -> None:
    """
    Delete a saved property evaluation.

    Requires authentication and ownership.
    """
    property_evaluation_service.delete_evaluation(session, eval_id, current_user.id)


# ---------------------------------------------------------------------------
# Ownership Comparison (GmbH vs. Private) endpoints
# ---------------------------------------------------------------------------


@router.post("/ownership-comparison/calculate")
async def calculate_ownership_comparison(
    request: OwnershipComparisonRequest,
) -> OwnershipComparisonResponse:
    """
    Calculate GmbH vs. private ownership comparison.

    No authentication required. Pure calculation, no persistence.
    """
    result = ownership_comparison_service.calculate_comparison(request)
    return OwnershipComparisonResponse(**result)


@router.get(
    "/ownership-comparison/share/{share_id}",
    dependencies=[Depends(share_view_rate_limit), Depends(public_share_headers)],
)
async def get_shared_ownership_comparison(
    share_id: str,
    session: SessionDep,
) -> OwnershipComparisonPublicResponse:
    """
    Get a shared ownership comparison by share_id.

    No authentication required. 404 once the owner stops sharing.
    """
    comparison = ownership_comparison_service.get_by_share_id(session, share_id)
    return OwnershipComparisonPublicResponse.from_model(comparison)


@router.post(
    "/ownership-comparison",
    status_code=status.HTTP_201_CREATED,
)
async def save_ownership_comparison(
    request: OwnershipComparisonRequest,
    current_user: CurrentUser,
    session: SessionDep,
) -> OwnershipComparisonSavedResponse:
    """
    Calculate and save an ownership comparison.

    Requires authentication.
    """
    comparison = ownership_comparison_service.save_comparison(
        session=session,
        user_id=current_user.id,
        inputs=request,
    )

    notification_service.create_notification(
        session,
        user_id=current_user.id,
        type=NotificationType.CALCULATION_SAVED,
        action_url=f"/calculators?tab=ownership&saved={comparison.id}",
        **notification_copy("ownership_comparison_saved"),
    )

    return OwnershipComparisonSavedResponse.model_validate(comparison)


@router.get("/ownership-comparison")
async def list_ownership_comparisons(
    current_user: CurrentUser,
    session: SessionDep,
) -> OwnershipComparisonListResponse:
    """
    Get all saved ownership comparisons for the current user.

    Requires authentication.
    """
    comparisons = ownership_comparison_service.list_user_comparisons(
        session, current_user.id
    )
    summaries = [OwnershipComparisonSummary.model_validate(c) for c in comparisons]
    return OwnershipComparisonListResponse(
        data=summaries,
        count=len(summaries),
    )


@router.get("/ownership-comparison/{calc_id}")
async def get_ownership_comparison(
    calc_id: uuid.UUID,
    current_user: CurrentUser,
    session: SessionDep,
) -> OwnershipComparisonSavedResponse:
    """
    Get a specific saved ownership comparison by ID.

    Requires authentication and ownership.
    """
    comparison = ownership_comparison_service.get_comparison(
        session, calc_id, current_user.id
    )
    return OwnershipComparisonSavedResponse.model_validate(comparison)


@router.delete(
    "/ownership-comparison/{calc_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_ownership_comparison(
    calc_id: uuid.UUID,
    current_user: CurrentUser,
    session: SessionDep,
) -> None:
    """
    Delete a saved ownership comparison.

    Requires authentication and ownership.
    """
    ownership_comparison_service.delete_comparison(session, calc_id, current_user.id)


@router.post("/ownership-comparison/{calc_id}/share")
async def share_ownership_comparison(
    calc_id: uuid.UUID,
    current_user: CurrentUser,
    session: SessionDep,
) -> ShareLinkResponse:
    """
    Create a public share link for a saved ownership comparison (idempotent).

    Requires authentication and ownership.
    """
    comparison = ownership_comparison_service.get_comparison(
        session, calc_id, current_user.id
    )
    return ShareLinkResponse(
        share_id=share_link_service.enable_share(session, comparison)
    )


@router.delete(
    "/ownership-comparison/{calc_id}/share",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def unshare_ownership_comparison(
    calc_id: uuid.UUID,
    current_user: CurrentUser,
    session: SessionDep,
) -> None:
    """
    Revoke the share link of a saved ownership comparison.

    Requires authentication and ownership.
    """
    comparison = ownership_comparison_service.get_comparison(
        session, calc_id, current_user.id
    )
    share_link_service.disable_share(session, comparison)


# ---------------------------------------------------------------------------
# Mietpreisbremse rent ceiling check
# ---------------------------------------------------------------------------


@router.get(
    "/rent-ceiling/check",
    summary="Check if current rent exceeds the Mietpreisbremse cap",
)
async def check_rent_ceiling(
    city: Annotated[
        Literal["berlin", "hamburg", "munich", "frankfurt"],
        Query(description="City covered by Mietpreisbremse"),
    ],
    postcode: Annotated[
        str,
        Query(min_length=5, max_length=5, description="5-digit German postcode"),
    ],
    size_sqm: Annotated[float, Query(gt=0, description="Apartment size in sqm")],
    current_rent: Annotated[
        float, Query(gt=0, description="Current monthly rent in EUR")
    ],
    session: SessionDep,
    building_year: Annotated[
        int | None,
        Query(ge=1800, le=2030, description="Building construction year (optional)"),
    ] = None,
) -> RentCeilingCheckResponse:
    """
    Check whether the current rent exceeds the Mietpreisbremse legal cap.

    The cap is Mietspiegel base rent × apartment size × 1.10.
    Returns a traffic-light status and overpayment/headroom amounts.

    No authentication required. Stateless lookup — no data is stored.
    """
    result = mietpreisbremse_service.check_rent_ceiling(
        session=session,
        city=city,
        postcode=postcode,
        size_sqm=size_sqm,
        current_rent=current_rent,
        building_year=building_year,
    )
    return RentCeilingCheckResponse(
        city=city,
        postcode=postcode,
        size_sqm=size_sqm,
        current_rent=current_rent,
        **result,
    )
