"""Bot protection on signup: Turnstile and the daily verification email cap.

Bots were creating accounts with made-up addresses, so every signup sent a
verification email that bounced. With a Turnstile secret configured, both
signup routes need a valid Turnstile token before they create an account or
send any email.
"""

import fakeredis
import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from app.core.config import settings
from app.crud import get_user_by_email
from app.services import turnstile_service
from app.services.rate_limit_service import (
    RESEND_VERIFICATION_DAILY_MAX,
    RESEND_VERIFICATION_MAX_ATTEMPTS,
)
from tests.utils.utils import random_email

AUTH = f"{settings.API_V1_STR}/auth"
_VALID_PASSWORD = "ValidPass1"
_TOKEN_HEADER = "X-Turnstile-Token"


@pytest.fixture(autouse=True)
def fake_redis(monkeypatch: pytest.MonkeyPatch) -> fakeredis.FakeRedis:
    fake = fakeredis.FakeRedis(decode_responses=True)
    monkeypatch.setattr("app.services.auth_service._redis_client", fake)
    monkeypatch.setattr("app.services.rate_limit_service._redis_client", fake)
    monkeypatch.setattr("app.services.email_verification_service._redis_client", fake)
    monkeypatch.setattr("app.services.password_reset_service._redis_client", fake)
    return fake


@pytest.fixture
def turnstile_on(
    monkeypatch: pytest.MonkeyPatch,
) -> list[tuple[str | None, str | None]]:
    """Turnstile configured; only the token "good" passes."""
    calls: list[tuple[str | None, str | None]] = []

    async def fake_verify(token: str | None, remote_ip: str | None) -> bool:
        calls.append((token, remote_ip))
        return token == "good"

    monkeypatch.setattr(settings, "TURNSTILE_SECRET_KEY", "secret")
    monkeypatch.setattr(turnstile_service, "verify", fake_verify)
    return calls


# ── /auth/register ────────────────────────────────────────────────────────────


@pytest.mark.usefixtures("turnstile_on")
def test_register_without_a_token_is_refused(client: TestClient, db: Session) -> None:
    email = random_email()
    r = client.post(
        f"{AUTH}/register", json={"email": email, "password": _VALID_PASSWORD}
    )
    assert r.status_code == 400
    assert r.json()["detail"]["code"] == "captcha_failed"
    assert get_user_by_email(session=db, email=email) is None


def test_register_with_a_refused_token_creates_nothing(
    client: TestClient, db: Session, turnstile_on: list[tuple[str | None, str | None]]
) -> None:
    email = random_email()
    r = client.post(
        f"{AUTH}/register",
        json={"email": email, "password": _VALID_PASSWORD},
        headers={_TOKEN_HEADER: "bad"},
    )
    assert r.status_code == 400
    assert get_user_by_email(session=db, email=email) is None
    assert turnstile_on == [("bad", "testclient")]


@pytest.mark.usefixtures("turnstile_on")
def test_register_with_a_valid_token_creates_the_account(
    client: TestClient, db: Session
) -> None:
    email = random_email()
    r = client.post(
        f"{AUTH}/register",
        json={"email": email, "password": _VALID_PASSWORD},
        headers={_TOKEN_HEADER: "good"},
    )
    assert r.status_code == 201
    assert get_user_by_email(session=db, email=email) is not None


def test_register_needs_no_token_when_turnstile_is_off(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "TURNSTILE_SECRET_KEY", None)
    r = client.post(
        f"{AUTH}/register",
        json={"email": random_email(), "password": _VALID_PASSWORD},
    )
    assert r.status_code == 201


# ── legacy /users/signup ──────────────────────────────────────────────────────


@pytest.mark.usefixtures("turnstile_on")
def test_legacy_signup_is_protected_too(client: TestClient, db: Session) -> None:
    email = random_email()
    r = client.post(
        f"{settings.API_V1_STR}/users/signup",
        json={"email": email, "password": "somepassword"},
    )
    assert r.status_code == 400
    assert r.json()["detail"]["code"] == "captcha_failed"
    assert get_user_by_email(session=db, email=email) is None

    ok = client.post(
        f"{settings.API_V1_STR}/users/signup",
        json={"email": email, "password": "somepassword"},
        headers={_TOKEN_HEADER: "good"},
    )
    assert ok.status_code == 200


# ── /auth/resend-verification daily cap ───────────────────────────────────────


def _clear_hourly_limit(fake: fakeredis.FakeRedis, email: str) -> None:
    """Simulate the hourly window passing; the daily count stays."""
    fake.delete(
        f"auth:ratelimit:resend_verification:attempts:{email}",
        f"auth:ratelimit:resend_verification:lockout:{email}",
    )


def test_resend_verification_has_a_daily_cap_per_address(
    client: TestClient, fake_redis: fakeredis.FakeRedis
) -> None:
    """An address that never verifies cannot be sent emails every hour."""
    email = random_email()
    client.post(f"{AUTH}/register", json={"email": email, "password": _VALID_PASSWORD})

    sent = 0
    while sent < RESEND_VERIFICATION_DAILY_MAX:
        for _ in range(RESEND_VERIFICATION_MAX_ATTEMPTS):
            if sent == RESEND_VERIFICATION_DAILY_MAX:
                break
            r = client.post(f"{AUTH}/resend-verification", json={"email": email})
            assert r.status_code == 200, f"request {sent + 1} was refused"
            sent += 1
        _clear_hourly_limit(fake_redis, email)

    r = client.post(f"{AUTH}/resend-verification", json={"email": email})
    assert r.status_code == 429
    assert r.headers["Retry-After"] == str(24 * 3600)


def test_daily_cap_is_per_address(
    client: TestClient, fake_redis: fakeredis.FakeRedis
) -> None:
    capped = random_email()
    for _ in range(RESEND_VERIFICATION_DAILY_MAX):
        client.post(f"{AUTH}/resend-verification", json={"email": capped})
        _clear_hourly_limit(fake_redis, capped)
    assert (
        client.post(f"{AUTH}/resend-verification", json={"email": capped}).status_code
        == 429
    )
    other = client.post(f"{AUTH}/resend-verification", json={"email": random_email()})
    assert other.status_code == 200
