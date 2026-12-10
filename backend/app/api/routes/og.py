"""Open Graph share images for shared calculations.

Each endpoint looks up the share id on every request (404 once the owner
stops sharing), builds the card from the calculation's public view and
returns a 1200x630 PNG.

Caching: the same ``no-store`` policy as the share JSON. A revoked link must
stop serving its figures straight away, and an image carries the same
figures as the public view. Link-preview services (WhatsApp, LinkedIn, Slack
and others) keep their own copy whatever we send, so a longer max-age would
only add stale copies in browsers and proxies. A render that misses the cache
takes around 90 ms of CPU, so it runs in a worker thread, and the renderer
caches PNGs by card content: re-fetches of the same figures cost a DB lookup.
HEAD requests get the headers only and are never rendered.
"""

import asyncio
from typing import Annotated

from fastapi import APIRouter, Path, Request, Response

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


# Backend share ids are secrets.token_urlsafe(8); the column is String(12)
ShareId = Annotated[str, Path(max_length=32)]


async def _png(request: Request, card: og_image_service.OgCard) -> Response:
    """PNG response for a card; HEAD gets the headers with an empty body."""
    if request.method == "HEAD":
        return Response(media_type="image/png", headers=PUBLIC_SHARE_HEADERS)
    png = await asyncio.to_thread(og_image_service.render_card, card)
    return Response(content=png, media_type="image/png", headers=PUBLIC_SHARE_HEADERS)


@router.api_route(
    "/evaluation/{share_id}.png",
    methods=_METHODS,
    response_class=Response,
    include_in_schema=False,
)
async def get_evaluation_og_image(
    request: Request, share_id: ShareId, session: SessionDep
) -> Response:
    """Share image of a shared property evaluation: verdict and 3 figures.

    No name and no address: the card is built from the public view only.
    """
    evaluation = property_evaluation_service.get_by_share_id(session, share_id)
    public = PropertyEvaluationPublicResponse.from_model(evaluation)
    return await _png(request, og_image_service.evaluation_card(public))


@router.api_route(
    "/financing/{share_id}.png",
    methods=_METHODS,
    response_class=Response,
    include_in_schema=False,
)
async def get_financing_og_image(
    request: Request, share_id: ShareId, session: SessionDep
) -> Response:
    """Share image of a shared mortgage eligibility check (no name)."""
    assessment = financing_service.get_by_share_id(session, share_id)
    public = FinancingAssessmentPublicResponse.from_model(assessment)
    return await _png(request, og_image_service.financing_card(public))


@router.api_route(
    "/ownership/{share_id}.png",
    methods=_METHODS,
    response_class=Response,
    include_in_schema=False,
)
async def get_ownership_og_image(
    request: Request, share_id: ShareId, session: SessionDep
) -> Response:
    """Share image of a shared GmbH vs. private comparison (no name)."""
    comparison = ownership_comparison_service.get_by_share_id(session, share_id)
    public = OwnershipComparisonPublicResponse.from_model(comparison)
    return await _png(request, og_image_service.ownership_card(public))
