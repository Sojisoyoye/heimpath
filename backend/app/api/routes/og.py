"""Open Graph share images for shared calculations.

Each endpoint looks up the share id on every request (404 once the owner
stops sharing), builds the card from the calculation's public view and
returns a 1200x630 PNG.

Caching: the same ``no-store`` policy as the share JSON. A revoked link must
stop serving its figures straight away, and an image carries the same
figures as the public view. Link-preview services (WhatsApp, LinkedIn, Slack
and others) keep their own copy whatever we send, so a longer max-age would
only add stale copies in browsers and proxies. Rendering is cheap and the
renderer caches PNGs by card content, so re-fetches cost a DB lookup.
"""

from fastapi import APIRouter, Response

from app.api.deps import SessionDep
from app.schemas.financing import FinancingAssessmentPublicResponse
from app.schemas.ownership_comparison import OwnershipComparisonPublicResponse
from app.schemas.property_evaluation import PropertyEvaluationPublicResponse
from app.services import (
    financing_service,
    og_image_service,
    ownership_comparison_service,
    property_evaluation_service,
)
from app.services.share_link_service import PUBLIC_SHARE_HEADERS

router = APIRouter(prefix="/og", tags=["og"])

# Link-preview crawlers sometimes probe with HEAD before GET. The images are
# URLs for og:image, not API calls, so they stay out of the OpenAPI schema
# (and the generated frontend client).
_METHODS = ["GET", "HEAD"]


def _png(card: og_image_service.OgCard) -> Response:
    return Response(
        content=og_image_service.render_card(card),
        media_type="image/png",
        headers=PUBLIC_SHARE_HEADERS,
    )


@router.api_route(
    "/evaluation/{share_id}.png",
    methods=_METHODS,
    response_class=Response,
    include_in_schema=False,
)
async def get_evaluation_og_image(share_id: str, session: SessionDep) -> Response:
    """Share image of a shared property evaluation: verdict and 3 figures.

    No name and no address: the card is built from the public view only.
    """
    evaluation = property_evaluation_service.get_by_share_id(session, share_id)
    public = PropertyEvaluationPublicResponse.from_model(evaluation)
    return _png(og_image_service.evaluation_card(public))


@router.api_route(
    "/financing/{share_id}.png",
    methods=_METHODS,
    response_class=Response,
    include_in_schema=False,
)
async def get_financing_og_image(share_id: str, session: SessionDep) -> Response:
    """Share image of a shared mortgage eligibility check (no name)."""
    assessment = financing_service.get_by_share_id(session, share_id)
    public = FinancingAssessmentPublicResponse.from_model(assessment)
    return _png(og_image_service.financing_card(public))


@router.api_route(
    "/ownership/{share_id}.png",
    methods=_METHODS,
    response_class=Response,
    include_in_schema=False,
)
async def get_ownership_og_image(share_id: str, session: SessionDep) -> Response:
    """Share image of a shared GmbH vs. private comparison (no name)."""
    comparison = ownership_comparison_service.get_by_share_id(session, share_id)
    public = OwnershipComparisonPublicResponse.from_model(comparison)
    return _png(og_image_service.ownership_card(public))
