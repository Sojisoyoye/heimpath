"""Cookie-authenticated changes need X-Requested-With (CSRF).

A cross-site form can make the browser send the session cookie, but it
cannot add a custom header without a CORS preflight. Requests authenticated
by an Authorization header, and routes that use no session cookie, are not
affected.
"""

import fakeredis
import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from app.core.config import settings
from app.services import auth_service
from tests.utils.user import create_random_user

API = settings.API_V1_STR
XHR = {"X-Requested-With": "XMLHttpRequest"}
CSRF_DETAIL = "Missing required X-Requested-With header."


@pytest.fixture(autouse=True)
def fake_redis(monkeypatch: pytest.MonkeyPatch) -> fakeredis.FakeRedis:
    fake = fakeredis.FakeRedis(decode_responses=True)
    monkeypatch.setattr("app.services.auth_service._redis_client", fake)
    monkeypatch.setattr("app.services.rate_limit_service._redis_client", fake)
    return fake


def _cookie_session(client: TestClient, db: Session) -> str:
    user = create_random_user(db)
    access = auth_service.create_access_token(subject=str(user.id))
    client.cookies.set("access_token", access)
    client.cookies.set(
        "refresh_token", auth_service.create_refresh_token(subject=str(user.id))
    )
    return access


def test_cookie_change_without_header_is_refused(
    client: TestClient, db: Session
) -> None:
    _cookie_session(client, db)
    r = client.patch(f"{API}/users/me", json={"full_name": "Mallory"})
    assert r.status_code == 403
    assert r.json()["detail"] == CSRF_DETAIL


def test_cookie_change_with_header_is_accepted(client: TestClient, db: Session) -> None:
    _cookie_session(client, db)
    r = client.patch(f"{API}/users/me", json={"full_name": "Alice"}, headers=XHR)
    assert r.status_code == 200
    assert r.json()["full_name"] == "Alice"


def test_cookie_delete_without_header_is_refused(
    client: TestClient, db: Session
) -> None:
    _cookie_session(client, db)
    r = client.delete(f"{API}/users/me/avatar")
    assert r.status_code == 403
    assert r.json()["detail"] == CSRF_DETAIL


def test_cookie_read_needs_no_header(client: TestClient, db: Session) -> None:
    _cookie_session(client, db)
    assert client.get(f"{API}/users/me").status_code == 200


def test_bearer_change_needs_no_header(client: TestClient, db: Session) -> None:
    access = _cookie_session(client, db)
    client.cookies.clear()
    r = client.patch(
        f"{API}/users/me",
        json={"full_name": "Bob"},
        headers={"Authorization": f"Bearer {access}"},
    )
    assert r.status_code == 200


def test_bearer_wins_over_cookie(client: TestClient, db: Session) -> None:
    """Cookie present too, but the Authorization header authenticates."""
    access = _cookie_session(client, db)
    r = client.patch(
        f"{API}/users/me",
        json={"full_name": "Carol"},
        headers={"Authorization": f"Bearer {access}"},
    )
    assert r.status_code == 200


def test_cookie_refresh_without_header_is_refused(
    client: TestClient, db: Session
) -> None:
    _cookie_session(client, db)
    r = client.post(f"{API}/auth/refresh", json={})
    assert r.status_code == 403
    r = client.post(f"{API}/auth/refresh", json={}, headers=XHR)
    assert r.status_code == 200


def test_cookie_logout_without_header_is_refused(
    client: TestClient, db: Session
) -> None:
    _cookie_session(client, db)
    assert client.post(f"{API}/auth/logout", json={}).status_code == 403
    assert client.post(f"{API}/auth/logout", json={}, headers=XHR).status_code == 204


def test_routes_without_a_session_cookie_are_not_affected(
    client: TestClient, db: Session
) -> None:
    """Login reads no session cookie: a stale one does not block it."""
    user = create_random_user(db)
    client.cookies.set("access_token", "stale")
    r = client.post(
        f"{API}/auth/login", json={"email": user.email, "password": "wrong-pass1"}
    )
    assert r.status_code == 401


def test_stripe_webhook_is_not_affected(client: TestClient) -> None:
    """Stripe calls the webhook without cookies or the header."""
    client.cookies.set("access_token", "stale")
    r = client.post(f"{API}/subscriptions/webhook", content=b"{}")
    assert r.status_code != 403 or r.json().get("detail") != CSRF_DETAIL
