"""A password change or reset signs out existing sessions.

Tokens carry ``iat``; ``user.password_changed_at`` rejects access and refresh
tokens issued before it. Changing the password keeps the current session
signed in with fresh cookies; a reset signs out everyone.
"""

from datetime import datetime, timedelta, timezone
from typing import Any

import fakeredis
import jwt
import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from app import crud
from app.core.config import settings
from app.core.security import ALGORITHM, token_revoked_by_password_change
from app.models import User, UserCreate
from app.services.password_reset_service import get_password_reset_service
from tests.utils.utils import random_email, random_lower_string

API = settings.API_V1_STR
XHR = {"X-Requested-With": "XMLHttpRequest"}


@pytest.fixture(autouse=True)
def fake_redis(monkeypatch: pytest.MonkeyPatch) -> fakeredis.FakeRedis:
    fake = fakeredis.FakeRedis(decode_responses=True)
    monkeypatch.setattr("app.services.auth_service._redis_client", fake)
    monkeypatch.setattr("app.services.rate_limit_service._redis_client", fake)
    monkeypatch.setattr("app.services.password_reset_service._redis_client", fake)
    return fake


def _user(db: Session) -> tuple[User, str]:
    password = random_lower_string()
    user = crud.create_user(
        session=db,
        user_create=UserCreate(email=random_email(), password=password),
    )
    return user, password


def _old_token(user: User, token_type: str, **extra: Any) -> str:
    """A token issued a minute ago, as an earlier login would have."""
    now = datetime.now(timezone.utc)
    claims: dict[str, Any] = {
        "sub": str(user.id),
        "type": token_type,
        "iat": now - timedelta(minutes=1),
        "exp": now + timedelta(minutes=30),
        **extra,
    }
    return jwt.encode(claims, settings.SECRET_KEY, algorithm=ALGORITHM)


def _old_session(user: User) -> tuple[str, str]:
    access = _old_token(user, "access")
    refresh = _old_token(user, "refresh", jti=random_lower_string())
    return access, refresh


def _me(client: TestClient, access: str) -> int:
    r = client.get(f"{API}/users/me", headers={"Authorization": f"Bearer {access}"})
    return r.status_code


def _refresh(client: TestClient, refresh: str) -> int:
    r = client.post(f"{API}/auth/refresh", json={"refresh_token": refresh})
    return r.status_code


# ── unit ──────────────────────────────────────────────────────────────────────


def test_no_password_change_revokes_nothing() -> None:
    assert not token_revoked_by_password_change({"iat": 1}, None)


def test_token_from_an_earlier_second_is_revoked() -> None:
    changed = datetime(2026, 12, 1, 12, 0, 0, 500_000, tzinfo=timezone.utc)
    iat = int(changed.timestamp()) - 1
    assert token_revoked_by_password_change({"iat": iat}, changed)


def test_token_from_the_same_second_is_kept() -> None:
    """iat has whole seconds: a token issued right after the change survives."""
    changed = datetime(2026, 12, 1, 12, 0, 0, 900_000, tzinfo=timezone.utc)
    assert not token_revoked_by_password_change(
        {"iat": int(changed.timestamp())}, changed
    )


def test_token_without_iat_is_revoked_after_a_change() -> None:
    changed = datetime(2026, 12, 1, tzinfo=timezone.utc)
    assert token_revoked_by_password_change({"sub": "x"}, changed)


# ── PATCH /users/me/password ──────────────────────────────────────────────────


def test_old_session_works_before_any_change(client: TestClient, db: Session) -> None:
    user, _ = _user(db)
    access, refresh = _old_session(user)
    assert _me(client, access) == 200
    assert _refresh(client, refresh) == 200


def test_password_change_signs_out_other_sessions(
    client: TestClient, db: Session
) -> None:
    user, password = _user(db)
    access, refresh = _old_session(user)

    r = client.patch(
        f"{API}/users/me/password",
        headers={"Authorization": f"Bearer {access}"},
        json={"current_password": password, "new_password": random_lower_string()},
    )
    assert r.status_code == 200

    assert _me(client, access) == 403
    assert _refresh(client, refresh) == 401


def test_password_change_keeps_the_current_session(
    client: TestClient, db: Session
) -> None:
    user, password = _user(db)
    access, _ = _old_session(user)
    client.cookies.set("access_token", access)

    r = client.patch(
        f"{API}/users/me/password",
        headers=XHR,
        json={"current_password": password, "new_password": random_lower_string()},
    )
    assert r.status_code == 200
    new_access = r.cookies.get("access_token")
    new_refresh = r.cookies.get("refresh_token")
    assert new_access
    assert new_access != access
    assert new_refresh
    assert r.cookies.get("logged_in") == "1"

    # The cookie jar now holds the fresh cookies: still signed in.
    assert client.get(f"{API}/users/me").status_code == 200
    assert _me(client, new_access) == 200
    client.cookies.clear()
    assert _refresh(client, new_refresh) == 200


# ── POST /auth/reset-password ─────────────────────────────────────────────────


def test_password_reset_signs_out_every_session(
    client: TestClient, db: Session
) -> None:
    user, _ = _user(db)
    access, refresh = _old_session(user)
    token = get_password_reset_service().generate_token(
        user_id=str(user.id), email=user.email
    )
    new_password = "NewSecure2x"

    r = client.post(
        f"{API}/auth/reset-password",
        json={"token": token.token, "new_password": new_password},
    )
    assert r.status_code == 200
    assert "access_token" not in r.cookies

    assert _me(client, access) == 403
    assert _refresh(client, refresh) == 401

    login = client.post(
        f"{API}/auth/login", json={"email": user.email, "password": new_password}
    )
    assert login.status_code == 200
    assert _me(client, login.json()["access_token"]) == 200
