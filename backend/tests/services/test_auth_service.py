"""Tests for JWT authentication service module-level functions."""

import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

import fakeredis
import jwt
import pybreaker
import pytest
import redis as redis_lib

from app.services.auth_service import (
    ALGORITHM,
    TokenData,
    TokenRefreshConflictError,
    TokenType,
    blacklist_token,
    create_access_token,
    create_refresh_token,
    decode_token,
    is_token_blacklisted,
    is_token_in_grace_period,
    logout,
    refresh_access_token,
    verify_token,
)


@pytest.fixture(autouse=True)
def fake_redis_client(monkeypatch: pytest.MonkeyPatch) -> fakeredis.FakeRedis:
    """Replace the Redis client with an isolated in-memory fake for every test."""
    fake = fakeredis.FakeRedis(decode_responses=True)
    monkeypatch.setattr("app.services.auth_service._redis_client", fake)
    return fake


# ── TokenType ─────────────────────────────────────────────────────────────────


class TestTokenType:
    def test_values(self) -> None:
        assert TokenType.ACCESS.value == "access"
        assert TokenType.REFRESH.value == "refresh"


# ── TokenData ─────────────────────────────────────────────────────────────────


class TestTokenData:
    def test_creation(self) -> None:
        user_id = uuid.uuid4()
        td = TokenData(
            sub=str(user_id),
            type=TokenType.ACCESS,
            exp=datetime.now(timezone.utc) + timedelta(hours=1),
        )
        assert td.sub == str(user_id)
        assert td.type == TokenType.ACCESS

    def test_with_jti(self) -> None:
        td = TokenData(
            sub="user-id",
            type=TokenType.REFRESH,
            exp=datetime.now(timezone.utc) + timedelta(days=7),
            jti="unique-token-id",
        )
        assert td.jti == "unique-token-id"


# ── create_access_token ───────────────────────────────────────────────────────


class TestCreateAccessToken:
    def test_returns_string(self) -> None:
        token = create_access_token(subject=str(uuid.uuid4()))
        assert isinstance(token, str) and len(token) > 0

    def test_default_expiry_60m(self) -> None:
        token = create_access_token(subject=str(uuid.uuid4()))
        payload = decode_token(token)
        assert payload is not None
        exp = datetime.fromtimestamp(payload["exp"], tz=timezone.utc)
        diff = exp - datetime.now(timezone.utc)
        assert timedelta(minutes=59) < diff < timedelta(minutes=61)

    def test_custom_expiry(self) -> None:
        token = create_access_token(
            subject=str(uuid.uuid4()), expires_delta=timedelta(hours=2)
        )
        payload = decode_token(token)
        assert payload is not None
        exp = datetime.fromtimestamp(payload["exp"], tz=timezone.utc)
        diff = exp - datetime.now(timezone.utc)
        assert timedelta(hours=1, minutes=59) < diff < timedelta(hours=2, minutes=1)

    def test_type_claim_is_access(self) -> None:
        payload = decode_token(create_access_token(subject=str(uuid.uuid4())))
        assert payload is not None
        assert payload["type"] == TokenType.ACCESS.value


# ── create_refresh_token ──────────────────────────────────────────────────────


class TestCreateRefreshToken:
    def test_type_claim_is_refresh(self) -> None:
        payload = decode_token(create_refresh_token(subject=str(uuid.uuid4())))
        assert payload is not None
        assert payload["type"] == TokenType.REFRESH.value

    def test_default_expiry_7d(self) -> None:
        payload = decode_token(create_refresh_token(subject=str(uuid.uuid4())))
        assert payload is not None
        exp = datetime.fromtimestamp(payload["exp"], tz=timezone.utc)
        diff = exp - datetime.now(timezone.utc)
        assert timedelta(days=6) < diff < timedelta(days=8)

    def test_has_jti(self) -> None:
        payload = decode_token(create_refresh_token(subject=str(uuid.uuid4())))
        assert payload is not None
        assert "jti" in payload and payload["jti"]

    def test_remember_me_30d(self) -> None:
        payload = decode_token(
            create_refresh_token(subject=str(uuid.uuid4()), remember_me=True)
        )
        assert payload is not None
        exp = datetime.fromtimestamp(payload["exp"], tz=timezone.utc)
        diff = exp - datetime.now(timezone.utc)
        assert timedelta(days=29) < diff < timedelta(days=31)


# ── decode_token ──────────────────────────────────────────────────────────────


class TestDecodeToken:
    def test_valid_token(self) -> None:
        user_id = str(uuid.uuid4())
        payload = decode_token(create_access_token(subject=user_id))
        assert payload is not None
        assert payload["sub"] == user_id

    def test_invalid_token_returns_none(self) -> None:
        assert decode_token("not.a.valid.token") is None

    def test_expired_token_returns_none(self) -> None:
        token = create_access_token(
            subject=str(uuid.uuid4()), expires_delta=timedelta(seconds=-1)
        )
        assert decode_token(token) is None

    def test_wrong_secret_returns_none(self) -> None:
        # Forge a token with a different secret
        bad_token = jwt.encode(
            {
                "sub": "x",
                "type": "access",
                "exp": datetime.now(timezone.utc) + timedelta(hours=1),
            },
            "wrong-secret",
            algorithm=ALGORITHM,
        )
        assert decode_token(bad_token) is None


# ── verify_token ──────────────────────────────────────────────────────────────


class TestVerifyToken:
    def test_valid_access_token(self) -> None:
        user_id = str(uuid.uuid4())
        td = verify_token(create_access_token(subject=user_id))
        assert td is not None
        assert td.sub == user_id
        assert td.type == TokenType.ACCESS

    def test_invalid_token_returns_none(self) -> None:
        assert verify_token("invalid.token") is None

    def test_blacklisted_token_returns_none(self) -> None:
        refresh = create_refresh_token(subject=str(uuid.uuid4()))
        payload = decode_token(refresh)
        assert payload is not None
        jti = payload["jti"]
        expires_at = datetime.fromtimestamp(payload["exp"], tz=timezone.utc)
        blacklist_token(jti, expires_at)
        assert verify_token(refresh) is None


# ── blacklist / is_blacklisted ────────────────────────────────────────────────


class TestBlacklist:
    def test_blacklisted_token_is_detected(self) -> None:
        refresh = create_refresh_token(subject=str(uuid.uuid4()))
        payload = decode_token(refresh)
        assert payload is not None
        jti = payload["jti"]
        expires_at = datetime.fromtimestamp(payload["exp"], tz=timezone.utc)

        assert not is_token_blacklisted(jti)
        blacklist_token(jti, expires_at)
        assert is_token_blacklisted(jti)

    def test_unknown_jti_not_blacklisted(self) -> None:
        assert not is_token_blacklisted("never-seen-jti")


# ── refresh_access_token ──────────────────────────────────────────────────────


class TestRefreshAccessToken:
    def test_returns_new_access_and_refresh_tokens(self) -> None:
        user_id = str(uuid.uuid4())
        old_refresh = create_refresh_token(subject=user_id)
        result = refresh_access_token(old_refresh)
        assert result is not None
        new_access, new_refresh = result
        access_payload = decode_token(new_access)
        assert access_payload is not None
        assert access_payload["sub"] == user_id
        assert access_payload["type"] == TokenType.ACCESS.value
        assert new_refresh != old_refresh

    def test_new_refresh_token_is_valid(self) -> None:
        user_id = str(uuid.uuid4())
        old_refresh = create_refresh_token(subject=user_id)
        result = refresh_access_token(old_refresh)
        assert result is not None
        _, new_refresh = result
        payload = decode_token(new_refresh)
        assert payload is not None
        assert payload["sub"] == user_id
        assert payload["type"] == TokenType.REFRESH.value

    def test_old_refresh_blacklisted_but_in_grace_period(self) -> None:
        old_refresh = create_refresh_token(subject=str(uuid.uuid4()))
        old_payload = decode_token(old_refresh)
        assert old_payload is not None
        result = refresh_access_token(old_refresh)
        assert result is not None
        assert is_token_blacklisted(old_payload["jti"])
        assert is_token_in_grace_period(old_payload["jti"])

    def test_grace_period_allows_concurrent_refresh(self) -> None:
        """Two near-simultaneous refreshes with the same old token both succeed."""
        old_refresh = create_refresh_token(subject=str(uuid.uuid4()))
        result1 = refresh_access_token(old_refresh)
        result2 = refresh_access_token(old_refresh)  # within grace window
        assert result1 is not None
        assert result2 is not None

    def test_expired_grace_period_rejects_old_token(
        self, fake_redis_client: fakeredis.FakeRedis
    ) -> None:
        """After the grace key expires the old token is definitively rejected."""
        old_refresh = create_refresh_token(subject=str(uuid.uuid4()))
        old_payload = decode_token(old_refresh)
        assert old_payload is not None
        refresh_access_token(old_refresh)
        # Simulate grace period expiry by removing the grace key
        fake_redis_client.delete(f"auth:refresh_grace:{old_payload['jti']}")
        assert refresh_access_token(old_refresh) is None

    def test_invalid_refresh_returns_none(self) -> None:
        assert refresh_access_token("invalid.refresh.token") is None

    def test_access_token_rejected_for_refresh(self) -> None:
        access = create_access_token(subject=str(uuid.uuid4()))
        assert refresh_access_token(access) is None

    def test_hard_blacklisted_refresh_returns_none(self) -> None:
        refresh = create_refresh_token(subject=str(uuid.uuid4()))
        payload = decode_token(refresh)
        assert payload is not None
        blacklist_token(
            payload["jti"],
            datetime.fromtimestamp(payload["exp"], tz=timezone.utc),
        )
        # No grace key → rejected
        assert refresh_access_token(refresh) is None


# ── logout ────────────────────────────────────────────────────────────────────


class TestLogout:
    def test_blacklists_refresh_token(self) -> None:
        refresh = create_refresh_token(subject=str(uuid.uuid4()))
        payload = decode_token(refresh)
        assert payload is not None
        jti = payload["jti"]

        result = logout(refresh)

        assert result is True
        assert is_token_blacklisted(jti)

    def test_invalid_token_returns_false(self) -> None:
        assert logout("invalid.token") is False

    def test_refresh_after_logout_fails(self) -> None:
        refresh = create_refresh_token(subject=str(uuid.uuid4()))
        logout(refresh)
        # logout uses blacklist_token (no grace key) so refresh is immediately rejected
        assert refresh_access_token(refresh) is None


# ── Redis circuit breaker behavior ────────────────────────────────────────────


class TestRedisCircuitBreakerBehavior:
    """Verify fail-safe / fail-open behavior when the Redis circuit is open."""

    def test_blacklist_token_does_not_raise_when_circuit_open(self) -> None:
        with patch("app.services.auth_service.redis_breaker") as mock_breaker:
            mock_breaker.call.side_effect = pybreaker.CircuitBreakerError()
            # Must not raise — logout should still succeed
            blacklist_token("test-jti", datetime.now(timezone.utc) + timedelta(hours=1))

    def test_blacklist_token_logs_warning_when_circuit_open(self) -> None:
        with patch("app.services.auth_service.redis_breaker") as mock_breaker:
            mock_breaker.call.side_effect = pybreaker.CircuitBreakerError()
            with patch("app.services.auth_service._logger") as mock_logger:
                blacklist_token(
                    "test-jti", datetime.now(timezone.utc) + timedelta(hours=1)
                )
            mock_logger.warning.assert_called_once()

    def test_is_token_blacklisted_returns_false_when_circuit_open(self) -> None:
        with patch("app.services.auth_service.redis_breaker") as mock_breaker:
            mock_breaker.call.side_effect = pybreaker.CircuitBreakerError()
            assert is_token_blacklisted("some-jti") is False

    def test_is_token_in_grace_period_returns_false_when_circuit_open(self) -> None:
        with patch("app.services.auth_service.redis_breaker") as mock_breaker:
            mock_breaker.call.side_effect = pybreaker.CircuitBreakerError()
            assert is_token_in_grace_period("some-jti") is False

    def test_blacklist_token_does_not_raise_when_redis_is_full(self) -> None:
        """Prod Redis uses noeviction: a full Redis refuses writes with OOM."""
        oom = redis_lib.exceptions.OutOfMemoryError("OOM command not allowed")
        with patch("app.services.auth_service.redis_breaker") as mock_breaker:
            mock_breaker.call.side_effect = oom
            blacklist_token("test-jti", datetime.now(timezone.utc) + timedelta(hours=1))
            assert is_token_blacklisted("test-jti") is False

    def test_blacklist_token_does_not_raise_on_redis_error(self) -> None:
        with patch("app.services.auth_service.redis_breaker") as mock_breaker:
            mock_breaker.call.side_effect = redis_lib.RedisError("connection refused")
            blacklist_token(
                "test-jti", datetime.now(timezone.utc) + timedelta(hours=1)
            )  # must not raise

    def test_rotate_refresh_token_logs_warning_when_grace_setex_fails(self) -> None:
        from app.services.auth_service import _rotate_refresh_token

        with patch("app.services.auth_service.redis_breaker") as mock_breaker:
            # First call (blacklist_token) succeeds; second call (grace setex) fails
            mock_breaker.call.side_effect = [None, pybreaker.CircuitBreakerError()]
            with patch("app.services.auth_service._logger") as mock_logger:
                _rotate_refresh_token(
                    "test-jti", datetime.now(timezone.utc) + timedelta(hours=1)
                )
            mock_logger.warning.assert_called_once()
            assert "grace window" in mock_logger.warning.call_args.args[0]


# ── refresh token lock (race condition guard) ─────────────────────────────────


class TestRefreshTokenLock:
    """Distributed lock prevents two concurrent rotations of the same token."""

    def test_raises_conflict_when_lock_already_held(
        self, fake_redis_client: fakeredis.FakeRedis
    ) -> None:
        """If another process holds the rotation lock, raise TokenRefreshConflictError."""
        refresh = create_refresh_token(subject=str(uuid.uuid4()))
        payload = decode_token(refresh)
        assert payload is not None
        jti = payload["jti"]

        # Simulate a concurrent process holding the lock
        fake_redis_client.set(f"auth:refresh_lock:{jti}", "1", ex=35)

        with pytest.raises(TokenRefreshConflictError):
            refresh_access_token(refresh)

    def test_lock_released_after_successful_refresh(
        self, fake_redis_client: fakeredis.FakeRedis
    ) -> None:
        """Lock key must not persist in Redis after a successful rotation."""
        refresh = create_refresh_token(subject=str(uuid.uuid4()))
        payload = decode_token(refresh)
        assert payload is not None
        jti = payload["jti"]

        result = refresh_access_token(refresh)

        assert result is not None
        assert not fake_redis_client.exists(f"auth:refresh_lock:{jti}")

    def test_lock_released_after_failed_validation(
        self, fake_redis_client: fakeredis.FakeRedis
    ) -> None:
        """Lock must be released even when the token is invalid after lock acquisition."""
        # A hard-blacklisted token (no grace key) causes verify_token to return None
        refresh = create_refresh_token(subject=str(uuid.uuid4()))
        payload = decode_token(refresh)
        assert payload is not None
        jti = payload["jti"]
        blacklist_token(jti, datetime.fromtimestamp(payload["exp"], tz=timezone.utc))

        result = refresh_access_token(refresh)

        assert result is None
        assert not fake_redis_client.exists(f"auth:refresh_lock:{jti}")

    def test_fail_open_when_redis_unavailable(self) -> None:
        """When Redis cannot be reached, allow refresh to proceed without locking."""
        refresh = create_refresh_token(subject=str(uuid.uuid4()))

        with patch("app.services.auth_service.redis_breaker") as mock_breaker:
            mock_breaker.call.side_effect = redis_lib.RedisError("unavailable")
            # Should succeed (fail-open) rather than raising
            result = refresh_access_token(refresh)

        assert result is not None
