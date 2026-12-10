"""Tests for Password Reset Service (Redis-backed)."""

import uuid
from datetime import datetime, timedelta, timezone

import fakeredis
import pytest

from app.services.password_reset_service import (
    PasswordResetToken,
    _delete_if_equals,
    _serialize_token,
    consume_token,
    generate_token,
    invalidate_user_tokens,
    verify_token,
)


@pytest.fixture(autouse=True)
def _fake_redis(monkeypatch: pytest.MonkeyPatch) -> fakeredis.FakeRedis:
    """Provide isolated fakeredis for every test."""
    fake = fakeredis.FakeRedis(decode_responses=True)
    monkeypatch.setattr("app.services.password_reset_service._redis_client", fake)
    return fake


@pytest.fixture
def user_id() -> str:
    """Sample user ID for testing."""
    return str(uuid.uuid4())


class TestPasswordResetToken:
    """Test PasswordResetToken named tuple."""

    def test_password_reset_token_creation(self) -> None:
        """Should create PasswordResetToken with all fields."""
        now = datetime.now(timezone.utc)
        token = PasswordResetToken(
            token="abc123",
            user_id="user-123",
            email="test@example.com",
            expires_at=now + timedelta(hours=1),
            created_at=now,
        )

        assert token.token == "abc123"
        assert token.user_id == "user-123"
        assert token.email == "test@example.com"
        assert token.expires_at > now
        assert token.created_at == now


class TestPasswordResetService:
    """Test PasswordResetService functionality."""

    def test_generate_token(self, user_id: str) -> None:
        """Should generate a reset token."""
        token = generate_token(user_id, "test@example.com")

        assert token is not None
        assert token.token is not None
        assert len(token.token) == 64  # 32 bytes = 64 hex chars
        assert token.user_id == user_id
        assert token.email == "test@example.com"

    def test_generate_token_sets_1_hour_expiry(self, user_id: str) -> None:
        """Token should expire in 1 hour."""
        token = generate_token(user_id, "test@example.com")
        now = datetime.now(timezone.utc)

        time_diff = token.expires_at - now
        # Should be approximately 1 hour (with some tolerance)
        assert timedelta(minutes=59) < time_diff < timedelta(hours=1, minutes=1)

    def test_generate_token_with_longer_validity(
        self, user_id: str, _fake_redis: fakeredis.FakeRedis
    ) -> None:
        """The new-account set-password link lasts as long as asked (7 days)."""
        token = generate_token(user_id, "test@example.com", valid_hours=168)
        now = datetime.now(timezone.utc)

        assert timedelta(days=7) - timedelta(minutes=1) < token.expires_at - now
        assert token.expires_at - now <= timedelta(days=7)
        assert _fake_redis.ttl(f"pwreset:token:{token.token}") > 167 * 3600
        assert verify_token(token.token) is not None

    def test_generate_token_invalidates_previous(self, user_id: str) -> None:
        """Generating new token should invalidate previous one."""
        token1 = generate_token(user_id, "test@example.com")
        token2 = generate_token(user_id, "test@example.com")

        # First token should be invalid
        assert verify_token(token1.token) is None
        # Second token should be valid
        assert verify_token(token2.token) is not None

    def test_verify_token_valid(self, user_id: str) -> None:
        """Should verify valid token."""
        generated = generate_token(user_id, "test@example.com")
        verified = verify_token(generated.token)

        assert verified is not None
        assert verified.user_id == user_id
        assert verified.email == "test@example.com"

    def test_verify_token_invalid(self) -> None:
        """Should return None for invalid token."""
        result = verify_token("invalid-token")

        assert result is None

    def test_verify_does_not_consume_token(self, user_id: str) -> None:
        """verify_token should not consume the token."""
        generated = generate_token(user_id, "test@example.com")

        # Verify multiple times
        result1 = verify_token(generated.token)
        result2 = verify_token(generated.token)

        assert result1 is not None
        assert result2 is not None

    def test_consume_token_valid(self, user_id: str) -> None:
        """Should consume valid token and return data."""
        generated = generate_token(user_id, "test@example.com")
        consumed = consume_token(generated.token)

        assert consumed is not None
        assert consumed.user_id == user_id

    def test_consume_token_removes_token(self, user_id: str) -> None:
        """Consumed token should not be usable again."""
        generated = generate_token(user_id, "test@example.com")
        consume_token(generated.token)

        # Token should be gone
        assert verify_token(generated.token) is None
        assert consume_token(generated.token) is None

    def test_consume_token_clears_user_mapping(
        self, user_id: str, _fake_redis: fakeredis.FakeRedis
    ) -> None:
        generated = generate_token(user_id, "test@example.com")
        consume_token(generated.token)

        assert _fake_redis.get(f"pwreset:user:{user_id}") is None
        assert _fake_redis.get(f"pwreset:token:{generated.token}") is None

    def test_consume_expired_token_returns_none(
        self, user_id: str, _fake_redis: fakeredis.FakeRedis
    ) -> None:
        """A stored token past expires_at is deleted and rejected."""
        generated = generate_token(user_id, "test@example.com")
        expired = generated._replace(
            expires_at=datetime.now(timezone.utc) - timedelta(seconds=1)
        )
        _fake_redis.set(f"pwreset:token:{generated.token}", _serialize_token(expired))

        assert consume_token(generated.token) is None
        assert _fake_redis.get(f"pwreset:token:{generated.token}") is None

    def test_user_mapping_is_only_deleted_if_it_still_matches(
        self, _fake_redis: fakeredis.FakeRedis
    ) -> None:
        """Compare-and-delete keeps a newer token's mapping."""
        _fake_redis.set("pwreset:user:u1", "newer")

        _delete_if_equals(_fake_redis, "pwreset:user:u1", "older")
        assert _fake_redis.get("pwreset:user:u1") == "newer"

        _delete_if_equals(_fake_redis, "pwreset:user:u1", "newer")
        assert _fake_redis.get("pwreset:user:u1") is None

    def test_consume_token_invalid(self) -> None:
        """Should return None for invalid token."""
        result = consume_token("invalid-token")

        assert result is None

    def test_invalidate_user_tokens(self, user_id: str) -> None:
        """Should invalidate all tokens for user."""
        generated = generate_token(user_id, "test@example.com")
        invalidate_user_tokens(user_id)

        assert verify_token(generated.token) is None

    def test_different_users_separate_tokens(self) -> None:
        """Different users should have separate tokens."""
        user1_id = str(uuid.uuid4())
        user2_id = str(uuid.uuid4())

        token1 = generate_token(user1_id, "user1@example.com")
        token2 = generate_token(user2_id, "user2@example.com")

        # Both tokens should be valid
        assert verify_token(token1.token) is not None
        assert verify_token(token2.token) is not None

        # Invalidating one should not affect the other
        invalidate_user_tokens(user1_id)
        assert verify_token(token1.token) is None
        assert verify_token(token2.token) is not None

    def test_token_is_cryptographically_random(self, user_id: str) -> None:
        """Generated tokens should be unique."""
        tokens = set()
        for _ in range(50):
            token = generate_token(user_id, "test@example.com")
            tokens.add(token.token)

        # All 50 tokens should be unique
        assert len(tokens) == 50
