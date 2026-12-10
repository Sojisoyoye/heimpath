"""Open Graph share images for shared calculations.

GET /api/v1/og/{kind}/{share_id}.png renders a 1200x630 PNG from the public
view of a shared calculation, 404s for unknown or revoked links, and never
puts the saved name or the address on the image.
"""

from collections.abc import Callable
from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlmodel import Session

from app.core.config import settings
from app.main import app
from app.services import og_image_service
from app.services.share_link_service import PUBLIC_SHARE_HEADERS
from tests.api.routes.test_calculation_share_links import (
    KINDS,
    ShareKind,
    _auth_headers,
    _save,
    _share,
)

API = settings.API_V1_STR

# Share kind (as in the share-link tests) -> OG image path segment
OG_KINDS = {
    "evaluation": "evaluation",
    "financing": "financing",
    "ownership": "ownership",
}
OG_SHARE_KINDS = [k for k in KINDS if k.name in OG_KINDS]

# Private strings from the saved payloads that must never reach an image
NEVER_ON_IMAGE = (
    "Sonnenallee",
    "12045",
    "Berlin",
    "Shared flat",
    "My check",
    "My portfolio",
    "87.654",
    "87654",
    "4321",
)


def _og_path(kind: ShareKind, share_id: str) -> str:
    return f"{API}/og/{OG_KINDS[kind.name]}/{share_id}.png"


@pytest.fixture
def owner(client: TestClient, db: Session) -> dict[str, str]:
    return _auth_headers(client, db, with_pass=True)


@pytest.fixture
def rendered_cards(
    monkeypatch: pytest.MonkeyPatch,
) -> list[og_image_service.OgCard]:
    """Record every card the endpoints hand to the renderer."""
    cards: list[og_image_service.OgCard] = []
    real_render: Callable[[og_image_service.OgCard], bytes] = (
        og_image_service.render_card
    )

    def spy(card: og_image_service.OgCard) -> bytes:
        cards.append(card)
        return real_render(card)

    monkeypatch.setattr(og_image_service, "render_card", spy)
    return cards


@pytest.mark.parametrize("kind", OG_SHARE_KINDS, ids=[k.name for k in OG_SHARE_KINDS])
class TestOgImages:
    def test_returns_png_of_og_size(
        self, client: TestClient, owner: dict[str, str], kind: ShareKind
    ) -> None:
        saved = _save(client, owner, kind)
        share_id = _share(client, owner, kind, saved["id"])
        client.cookies.clear()

        r = client.get(_og_path(kind, share_id))

        assert r.status_code == 200
        assert r.headers["content-type"] == "image/png"
        for header, value in PUBLIC_SHARE_HEADERS.items():
            assert r.headers[header] == value
        image = Image.open(BytesIO(r.content))
        assert image.format == "PNG"
        assert image.size == (1200, 630)
        assert len(r.content) < 100_000

    def test_head_returns_headers_without_rendering(
        self,
        client: TestClient,
        owner: dict[str, str],
        kind: ShareKind,
        rendered_cards: list[og_image_service.OgCard],
    ) -> None:
        saved = _save(client, owner, kind)
        share_id = _share(client, owner, kind, saved["id"])

        r = client.head(_og_path(kind, share_id))

        assert r.status_code == 200
        assert r.content == b""
        assert r.headers["content-type"] == "image/png"
        for header, value in PUBLIC_SHARE_HEADERS.items():
            assert r.headers[header] == value
        assert rendered_cards == []

    def test_head_on_revoked_link_404s(
        self, client: TestClient, owner: dict[str, str], kind: ShareKind
    ) -> None:
        saved = _save(client, owner, kind)
        share_id = _share(client, owner, kind, saved["id"])
        client.delete(kind.share_path(saved["id"]), headers=owner)
        assert client.head(_og_path(kind, share_id)).status_code == 404

    def test_revoked_link_404s(
        self, client: TestClient, owner: dict[str, str], kind: ShareKind
    ) -> None:
        saved = _save(client, owner, kind)
        share_id = _share(client, owner, kind, saved["id"])
        assert client.get(_og_path(kind, share_id)).status_code == 200

        client.delete(kind.share_path(saved["id"]), headers=owner)

        r = client.get(_og_path(kind, share_id))
        assert r.status_code == 404
        assert r.headers["Cache-Control"] == "no-store"

    def test_unknown_id_404s(self, client: TestClient, kind: ShareKind) -> None:
        r = client.get(_og_path(kind, "doesNotExist1"))
        assert r.status_code == 404
        assert r.headers["Cache-Control"] == "no-store"

    def test_image_has_no_name_or_address(
        self,
        client: TestClient,
        owner: dict[str, str],
        kind: ShareKind,
        rendered_cards: list[og_image_service.OgCard],
    ) -> None:
        saved = _save(client, owner, kind)
        share_id = _share(client, owner, kind, saved["id"])

        assert client.get(_og_path(kind, share_id)).status_code == 200

        assert len(rendered_cards) == 1
        rendered = repr(rendered_cards[0])
        for needle in NEVER_ON_IMAGE:
            assert needle not in rendered, needle


def test_evaluation_card_shows_verdict_and_three_figures(
    client: TestClient,
    owner: dict[str, str],
    rendered_cards: list[og_image_service.OgCard],
) -> None:
    kind = next(k for k in KINDS if k.name == "evaluation")
    saved = _save(client, owner, kind)
    share_id = _share(client, owner, kind, saved["id"])
    public = client.get(kind.public_path(share_id)).json()

    client.get(_og_path(kind, share_id))

    card = rendered_cards[0]
    assert card.kicker == "Property evaluation"
    assert "a month before tax" in card.headline
    assert (
        og_image_service.format_signed_eur(public["monthly_cashflow_pretax"])
        in card.headline
    )
    assert dict(card.figures) == {
        "Purchase price": "300.000 €",
        "Gross rental yield": og_image_service.format_pct_from_decimal(
            public["gross_rental_yield"]
        ),
        "Price per m²": "5.000 €",
    }


def test_overlong_share_id_is_rejected(client: TestClient) -> None:
    assert client.get(f"{API}/og/evaluation/{'a' * 33}.png").status_code == 422


def test_og_images_are_not_in_the_openapi_schema() -> None:
    """Image URLs for og:image, not API calls: no generated client methods."""
    paths = app.openapi()["paths"]
    assert not [path for path in paths if path.startswith(f"{API}/og")]
