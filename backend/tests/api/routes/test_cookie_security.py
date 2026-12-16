"""Tests for configurable SameSite auth cookies and multipart CSRF header."""

import io
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from app import crud
from app.core.config import settings
from app.models import UserCreate
from tests.utils.utils import random_email, random_lower_string

API = settings.API_V1_STR
# The app's API client sends this; cookie-authenticated changes need it.
XHR = {"X-Requested-With": "XMLHttpRequest"}


def _create_verified_user(db: Session) -> tuple[str, str]:
    email = random_email()
    password = f"Aa1!{random_lower_string()[:10]}"
    user_in = UserCreate(email=email, password=password, email_verified=True)
    crud.create_user(session=db, user_create=user_in)
    return email, password


def _set_cookie_headers(response) -> list[str]:
    return response.headers.get_list("set-cookie")


def test_cookie_samesite_defaults_to_lax_in_all_environments() -> None:
    """COOKIE_SAMESITE defaults to lax even in staging and production."""
    assert settings.COOKIE_SAMESITE == "lax"
    with patch.object(settings, "ENVIRONMENT", "production"):
        assert settings.effective_cookie_samesite == "lax"
    with patch.object(settings, "ENVIRONMENT", "staging"):
        assert settings.effective_cookie_samesite == "lax"


def test_cookie_samesite_configurable_and_clamped_locally() -> None:
    """COOKIE_SAMESITE=none applies in HTTPS envs but clamps to lax on local HTTP."""
    with (
        patch.object(settings, "COOKIE_SAMESITE", "none"),
        patch.object(settings, "ENVIRONMENT", "staging"),
    ):
        assert settings.effective_cookie_samesite == "none"

    with (
        patch.object(settings, "COOKIE_SAMESITE", "none"),
        patch.object(settings, "ENVIRONMENT", "local"),
    ):
        assert settings.effective_cookie_samesite == "lax"


def test_login_refresh_logout_cookie_lifecycle_uses_lax_by_default(
    client: TestClient, db: Session
) -> None:
    """End-to-end login -> refresh -> logout sets, rotates, and clears Lax cookies."""
    email, password = _create_verified_user(db)

    with patch.object(settings, "ENVIRONMENT", "staging"):
        login_res = client.post(
            f"{API}/auth/login",
            json={"email": email, "password": password, "remember_me": False},
        )
        assert login_res.status_code == 200
        login_cookies = _set_cookie_headers(login_res)
        assert len(login_cookies) == 3
        for cookie in login_cookies:
            assert "samesite=lax" in cookie.lower()
            assert "secure" in cookie.lower()

        refresh_token = login_res.json()["refresh_token"]
        refresh_res = client.post(
            f"{API}/auth/refresh",
            json={},
            headers=XHR,
            cookies={"refresh_token": refresh_token},
        )
        assert refresh_res.status_code == 200
        refresh_cookies = _set_cookie_headers(refresh_res)
        assert len(refresh_cookies) == 3
        for cookie in refresh_cookies:
            assert "samesite=lax" in cookie.lower()

        rotated_refresh = refresh_res.json()["refresh_token"]
        logout_res = client.post(
            f"{API}/auth/logout",
            json={},
            headers=XHR,
            cookies={"refresh_token": rotated_refresh},
        )
        assert logout_res.status_code == 204
        logout_cookies = _set_cookie_headers(logout_res)
        assert len(logout_cookies) == 3
        for cookie in logout_cookies:
            assert "samesite=lax" in cookie.lower()
            assert "max-age=0" in cookie.lower()

        # Token invalidated after logout
        reuse_res = client.post(
            f"{API}/auth/refresh",
            json={},
            headers=XHR,
            cookies={"refresh_token": rotated_refresh},
        )
        assert reuse_res.status_code == 401


def test_login_respects_configured_samesite_none_for_cross_site_env(
    client: TestClient, db: Session
) -> None:
    """When COOKIE_SAMESITE=none in a non-local env, auth cookies carry SameSite=none."""
    email, password = _create_verified_user(db)

    with (
        patch.object(settings, "ENVIRONMENT", "staging"),
        patch.object(settings, "COOKIE_SAMESITE", "none"),
    ):
        login_res = client.post(
            f"{API}/auth/login",
            json={"email": email, "password": password},
        )
        assert login_res.status_code == 200
        for cookie in _set_cookie_headers(login_res):
            assert "samesite=none" in cookie.lower()


@pytest.mark.parametrize(
    ("method", "path", "filename", "content_type"),
    [
        ("PUT", f"{API}/users/me/avatar", "avatar.png", "image/png"),
        ("POST", f"{API}/documents/upload", "doc.pdf", "application/pdf"),
        ("POST", f"{API}/contracts/analyze", "contract.pdf", "application/pdf"),
        (
            "POST",
            f"{API}/calculators/property-evaluations/import/pdf",
            "expose.pdf",
            "application/pdf",
        ),
    ],
)
def test_cookie_authenticated_multipart_requires_x_requested_with(
    client: TestClient,
    db: Session,
    method: str,
    path: str,
    filename: str,
    content_type: str,
) -> None:
    """Cookie-authenticated multipart mutations reject missing X-Requested-With with 403."""
    email, password = _create_verified_user(db)
    login_res = client.post(
        f"{API}/auth/login",
        json={"email": email, "password": password},
    )
    assert login_res.status_code == 200
    access_token = login_res.json()["access_token"]

    # Cookie auth without X-Requested-With -> 403
    blocked = client.request(
        method,
        path,
        cookies={"access_token": access_token},
        files={"file": (filename, io.BytesIO(b"not-valid"), content_type)},
    )
    assert blocked.status_code == 403
    assert "X-Requested-With" in blocked.json()["detail"]

    # Cookie auth WITH X-Requested-With passes CSRF gate (reaches route validation, not 403)
    allowed = client.request(
        method,
        path,
        cookies={"access_token": access_token},
        headers={"X-Requested-With": "XMLHttpRequest"},
        files={"file": (filename, io.BytesIO(b"not-valid"), content_type)},
    )
    assert allowed.status_code != 403

    # Bearer auth without X-Requested-With passes CSRF gate (not cookie CSRF)
    bearer_allowed = client.request(
        method,
        path,
        headers={"Authorization": f"Bearer {access_token}"},
        files={"file": (filename, io.BytesIO(b"not-valid"), content_type)},
    )
    assert bearer_allowed.status_code != 403
