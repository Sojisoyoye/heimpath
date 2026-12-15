"""Share links: per-IP view limit, 128-bit ids, and the contract timeout (audit v4)."""

import secrets
from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from app.api.deps import share_view_rate_limit
from app.core.config import settings
from app.core.middleware import _LONG_TIMEOUT_PREFIXES
from app.services import rate_limit_service, share_link_service

SHARED_ROUTES = (
    "/calculators/hidden-costs/share/{id}",
    "/calculators/property-evaluations/share/{id}",
    "/calculators/ownership-comparison/share/{id}",
    "/financing/eligibility/share/{id}",
    "/contracts/shared/{id}",
    "/documents/shared/{id}",
    "/og/evaluation/{id}.png",
    "/og/financing/{id}.png",
    "/og/ownership/{id}.png",
)


@pytest.mark.parametrize("route", SHARED_ROUTES)
def test_share_view_over_the_limit_is_429(
    client: TestClient, monkeypatch: pytest.MonkeyPatch, route: str
) -> None:
    locked = rate_limit_service.RateLimitInfo(
        is_locked=True,
        attempts_remaining=0,
        lockout_expires_at=datetime.now(timezone.utc) + timedelta(seconds=42),
    )
    monkeypatch.setattr(rate_limit_service, "record_share_view", lambda _ip: locked)

    url = f"{settings.API_V1_STR}{route.format(id='doesnotexist')}"
    response = client.get(url)

    assert response.status_code == 429
    assert 0 < int(response.headers["Retry-After"]) <= 42
    assert response.headers["Cache-Control"] == "no-store"


def test_og_preview_over_the_limit_is_429(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    locked = rate_limit_service.RateLimitInfo(
        is_locked=True,
        attempts_remaining=0,
        lockout_expires_at=datetime.now(timezone.utc) + timedelta(seconds=42),
    )
    monkeypatch.setattr(rate_limit_service, "record_share_view", lambda _ip: locked)

    response = client.get(f"{settings.API_V1_STR}/og/evaluation/doesnotexist")

    assert response.status_code == 429
    assert 0 < int(response.headers["Retry-After"]) <= 42
    assert response.headers["Cache-Control"] == "no-store"


# /documents/shared uses the async session, which the module-scoped sync
# TestClient cannot drive after other async tests; the 429 test above covers
# its wiring, and the limiter itself is tested directly below.
SYNC_SHARED_ROUTES = tuple(r for r in SHARED_ROUTES if not r.startswith("/documents"))


@pytest.mark.parametrize("route", SYNC_SHARED_ROUTES)
def test_share_view_under_the_limit_reaches_the_route(
    client: TestClient, monkeypatch: pytest.MonkeyPatch, route: str
) -> None:
    seen: list[str] = []

    def record(ip: str) -> rate_limit_service.RateLimitInfo:
        seen.append(ip)
        return rate_limit_service.RateLimitInfo(
            is_locked=False, attempts_remaining=59, lockout_expires_at=None
        )

    monkeypatch.setattr(rate_limit_service, "record_share_view", record)

    url = f"{settings.API_V1_STR}{route.format(id='doesnotexist')}"
    response = client.get(url)

    assert response.status_code == 404
    assert len(seen) == 1


def test_limiter_records_the_client_ip(monkeypatch: pytest.MonkeyPatch) -> None:
    seen: list[str] = []

    def record(ip: str) -> rate_limit_service.RateLimitInfo:
        seen.append(ip)
        return rate_limit_service.RateLimitInfo(
            is_locked=False, attempts_remaining=59, lockout_expires_at=None
        )

    monkeypatch.setattr(rate_limit_service, "record_share_view", record)
    request = MagicMock()
    request.client.host = "203.0.113.7"

    share_view_rate_limit(request)

    assert seen == ["203.0.113.7"]


def test_new_share_ids_are_128_bit() -> None:
    assert share_link_service.SHARE_ID_BYTES == 16
    assert len(secrets.token_urlsafe(share_link_service.SHARE_ID_BYTES)) == 22


def test_contract_routes_get_the_long_timeout() -> None:
    assert f"{settings.API_V1_STR}/contracts" in _LONG_TIMEOUT_PREFIXES
