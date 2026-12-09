"""Tests for the one-time Buyer Pass lifecycle (#312)."""

from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest

from app.core.config import settings
from app.services import buyer_pass_service as svc
from app.services.entitlements import buyer_pass_active, paid_access

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=timezone.utc)


def _user(expires: datetime | None = None) -> SimpleNamespace:
    return SimpleNamespace(buyer_pass_expires_at=expires)


def test_first_purchase_grants_12_months() -> None:
    user = _user()
    assert svc.extend_pass(user, now=NOW) == datetime(
        2027, 12, 9, 12, tzinfo=timezone.utc
    )


def test_repurchase_extends_from_current_end() -> None:
    user = _user(datetime(2027, 3, 1, tzinfo=timezone.utc))
    assert svc.extend_pass(user, now=NOW) == datetime(2028, 3, 1, tzinfo=timezone.utc)


def test_expired_pass_restarts_from_now() -> None:
    user = _user(datetime(2026, 1, 1, tzinfo=timezone.utc))
    assert svc.extend_pass(user, now=NOW) == datetime(
        2027, 12, 9, 12, tzinfo=timezone.utc
    )


def test_naive_expiry_treated_as_utc() -> None:
    user = _user(datetime(2027, 3, 1))
    assert svc.extend_pass(user, now=NOW).tzinfo is not None


def test_lifetime_when_duration_zero(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "PASS_DURATION_MONTHS", 0)
    assert svc.extend_pass(_user(), now=NOW) == svc.LIFETIME_EXPIRY


def test_refund_removes_one_period() -> None:
    user = _user(datetime(2028, 3, 1, tzinfo=timezone.utc))
    assert svc.revoke_pass_period(user, now=NOW) == datetime(
        2027, 3, 1, tzinfo=timezone.utc
    )


def test_refund_of_only_pass_clears_access() -> None:
    user = _user(datetime(2027, 12, 9, 12, tzinfo=timezone.utc))
    assert svc.revoke_pass_period(user, now=NOW) is None
    assert user.buyer_pass_expires_at is None


def test_refund_without_pass_is_noop() -> None:
    assert svc.revoke_pass_period(_user(), now=NOW) is None


def test_entitlement_helpers() -> None:
    future = NOW + timedelta(days=1)
    assert buyer_pass_active(future, now=NOW)
    assert not buyer_pass_active(NOW - timedelta(seconds=1), now=NOW)
    assert not buyer_pass_active(None)
    assert paid_access(is_superuser=True, tier="free", buyer_pass_expires_at=None)
    assert paid_access(is_superuser=False, tier="premium", buyer_pass_expires_at=None)
    assert not paid_access(is_superuser=False, tier="free", buyer_pass_expires_at=None)


def test_reminder_email_mentions_date_and_no_auto_renewal() -> None:
    email = svc.build_reminder_email("Ada <script>", NOW + timedelta(days=14))
    assert "23 December 2026" in email.subject
    assert "&lt;script&gt;" in email.html_content
    assert "No subscription" in email.html_content


def test_send_reminders_skips_without_email_config(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "SMTP_HOST", None)
    monkeypatch.setattr(settings, "RESEND_API_KEY", None)
    monkeypatch.setattr(settings, "SENDGRID_API_KEY", None)
    assert svc.send_expiry_reminders(None, now=NOW) == 0
