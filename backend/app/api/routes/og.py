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

from dataclasses import dataclass
from html import escape
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Path, Request, Response
from fastapi.responses import HTMLResponse

from app.api.deps import SessionDep, share_view_rate_limit
from app.core.config import settings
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

router = APIRouter(
    prefix="/og",
    tags=["og"],
    dependencies=[Depends(share_view_rate_limit)],
)

# Link-preview crawlers sometimes probe with HEAD before GET. The images are
# URLs for og:image, not API calls, so they stay out of the OpenAPI schema
# (and the generated frontend client).
_METHODS = ["GET", "HEAD"]


# Backend share ids are secrets.token_urlsafe(8); the column is String(12)
ShareId = Annotated[str, Path(max_length=32)]


def _png(request: Request, card: og_image_service.OgCard) -> Response:
    """PNG response for a card; HEAD gets the headers with an empty body."""
    if request.method == "HEAD":
        return Response(media_type="image/png", headers=PUBLIC_SHARE_HEADERS)
    png = og_image_service.render_card(card)
    return Response(content=png, media_type="image/png", headers=PUBLIC_SHARE_HEADERS)


@router.api_route(
    "/evaluation/{share_id}.png",
    methods=_METHODS,
    response_class=Response,
    include_in_schema=False,
)
def get_evaluation_og_image(
    request: Request, share_id: ShareId, session: SessionDep
) -> Response:
    """Share image of a shared property evaluation: verdict and 3 figures.

    No name and no address: the card is built from the public view only.
    """
    evaluation = property_evaluation_service.get_by_share_id(session, share_id)
    public = PropertyEvaluationPublicResponse.from_model(evaluation)
    return _png(request, og_image_service.evaluation_card(public))


@router.api_route(
    "/financing/{share_id}.png",
    methods=_METHODS,
    response_class=Response,
    include_in_schema=False,
)
def get_financing_og_image(
    request: Request, share_id: ShareId, session: SessionDep
) -> Response:
    """Share image of a shared mortgage eligibility check (no name)."""
    assessment = financing_service.get_by_share_id(session, share_id)
    public = FinancingAssessmentPublicResponse.from_model(assessment)
    return _png(request, og_image_service.financing_card(public))


@router.api_route(
    "/ownership/{share_id}.png",
    methods=_METHODS,
    response_class=Response,
    include_in_schema=False,
)
def get_ownership_og_image(
    request: Request, share_id: ShareId, session: SessionDep
) -> Response:
    """Share image of a shared GmbH vs. private comparison (no name)."""
    comparison = ownership_comparison_service.get_by_share_id(session, share_id)
    public = OwnershipComparisonPublicResponse.from_model(comparison)
    return _png(request, og_image_service.ownership_card(public))


# ---------------------------------------------------------------------------
# Preview pages for link-preview crawlers
# ---------------------------------------------------------------------------
#
# The frontend is a single-page app: crawlers that don't run JavaScript only
# see index.html's generic tags. Vercel rewrites crawler requests for
# /shared/{kind}/{id} here (see frontend/vercel.json), and this page carries
# the tags for that share, with og:image pointing at the PNG above. People
# who land here anyway are sent on to the real page.

PreviewKind = Literal["evaluation", "financing", "ownership"]

# Share ids are URL-safe base64; no dot, so "{id}.png" never matches here.
PreviewShareId = Annotated[str, Path(max_length=32, pattern=r"^[A-Za-z0-9_-]+$")]


@dataclass(frozen=True)
class _PreviewText:
    title: str
    description: str
    alt: str


# Same wording as the frontend's sharedResultHead for each page.
_PREVIEW_TEXT: dict[str, _PreviewText] = {
    "evaluation": _PreviewText(
        "Shared Property Evaluation - HeimPath",
        "A property evaluation shared on HeimPath: monthly cashflow and yield "
        "before tax.",
        "HeimPath property evaluation: verdict and key figures before tax",
    ),
    "financing": _PreviewText(
        "Shared Mortgage Eligibility Assessment - HeimPath",
        "A mortgage eligibility check shared on HeimPath: score, likelihood "
        "and a loan range.",
        "HeimPath mortgage eligibility check: likelihood and score",
    ),
    "ownership": _PreviewText(
        "Shared GmbH vs. Private Comparison - HeimPath",
        "A GmbH vs. private ownership comparison shared on HeimPath: relative "
        "results only.",
        "HeimPath GmbH vs. private ownership comparison result",
    ),
}

_LOOKUPS = {
    "evaluation": property_evaluation_service.get_by_share_id,
    "financing": financing_service.get_by_share_id,
    "ownership": ownership_comparison_service.get_by_share_id,
}

_NOT_FOUND_TEXT = _PreviewText(
    "HeimPath",
    "Know if an apartment in Germany is worth buying, before you buy it.",
    "HeimPath. Buying property in Germany",
)


def _api_origin(request: Request) -> str:
    """Public origin of this API, as the crawler reached it."""
    proto = request.headers.get("x-forwarded-proto", request.url.scheme)
    host = request.headers.get("x-forwarded-host") or request.headers.get(
        "host", request.url.netloc
    )
    return f"{proto.split(',')[0].strip()}://{host.split(',')[0].strip()}"


def _preview_html(
    text: _PreviewText, page_url: str, image_url: str, image_type: str
) -> str:
    t, d, a = escape(text.title), escape(text.description), escape(text.alt)
    url, img = escape(page_url), escape(image_url)
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{t}</title>
<meta name="description" content="{d}">
<meta name="robots" content="noindex, nofollow">
<meta property="og:type" content="website">
<meta property="og:site_name" content="HeimPath">
<meta property="og:title" content="{t}">
<meta property="og:description" content="{d}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{img}">
<meta property="og:image:type" content="{image_type}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{a}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{t}">
<meta name="twitter:description" content="{d}">
<meta name="twitter:image" content="{img}">
<meta http-equiv="refresh" content="0; url={url}">
</head>
<body><a href="{url}">{t}</a></body>
</html>
"""


@router.api_route(
    "/{kind}/{share_id}",
    methods=_METHODS,
    response_class=HTMLResponse,
    include_in_schema=False,
)
def get_share_preview_page(
    request: Request,
    kind: PreviewKind,
    share_id: PreviewShareId,
    session: SessionDep,
) -> HTMLResponse:
    """Meta tags of a shared calculation for link-preview crawlers.

    Unknown or revoked links get a 404 with the generic HeimPath card, so a
    stopped share never shows its figures in a new preview.
    """
    frontend = settings.FRONTEND_HOST.rstrip("/")
    page_url = f"{frontend}/shared/{kind}/{share_id}"
    try:
        _LOOKUPS[kind](session, share_id)
    except HTTPException as exc:
        if exc.status_code != 404:
            raise
        html = _preview_html(
            _NOT_FOUND_TEXT, page_url, f"{frontend}/images/og/default.png", "image/png"
        )
        return HTMLResponse(
            "" if request.method == "HEAD" else html,
            status_code=404,
            headers=PUBLIC_SHARE_HEADERS,
        )
    image_url = f"{_api_origin(request)}{settings.API_V1_STR}/og/{kind}/{share_id}.png"
    html = _preview_html(_PREVIEW_TEXT[kind], page_url, image_url, "image/png")
    return HTMLResponse(
        "" if request.method == "HEAD" else html, headers=PUBLIC_SHARE_HEADERS
    )
