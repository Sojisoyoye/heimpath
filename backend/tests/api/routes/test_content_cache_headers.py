"""Public reference content is browser-cacheable; user-specific routes are not."""

import uuid

import pytest
from fastapi.testclient import TestClient

from app.core.config import settings

API = settings.API_V1_STR

CACHED_ROUTES = (
    "/glossary/",
    "/glossary/search?q=notar",
    "/glossary/categories",
    "/laws/",
    "/laws/search?q=grunderwerb",
    "/laws/categories",
    "/laws/by-journey-step/unknown-step",
    "/articles/",
    "/articles/search?q=notar",
    "/articles/categories",
)


@pytest.mark.parametrize("route", CACHED_ROUTES)
def test_reference_content_is_browser_cacheable(client: TestClient, route: str) -> None:
    response = client.get(f"{API}{route}")

    assert response.status_code == 200
    assert (
        response.headers["cache-control"]
        == "private, max-age=300, stale-while-revalidate=600"
    )
    assert "Accept-Language" in response.headers["vary"]


@pytest.mark.parametrize(
    "route",
    (f"/laws/{uuid.uuid4()}", "/articles/no-such-article"),
)
def test_user_specific_detail_routes_are_not_cached(
    client: TestClient, route: str
) -> None:
    response = client.get(f"{API}{route}")

    assert "max-age" not in response.headers.get("cache-control", "")
