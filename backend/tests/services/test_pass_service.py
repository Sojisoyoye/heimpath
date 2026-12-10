"""Unit tests for the HeimPath Pass entitlements and catalog (task #312)."""

from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest

from app.core.config import settings
from app.core.passes import THE_PASS, PassCode, get_pass, get_pass_for_price
from app.models import SubscriptionTier
from app.services import entitlements, pass_service

NOW = datetime.now(timezone.utc)


def _u(**kw):
    base = {
        "subscription_tier": SubscriptionTier.FREE,
        "pass_code": None,
        "pass_expires_at": None,
        "is_superuser": False,
    }
    base.update(kw)
    return SimpleNamespace(**base)


def _with_pass(**kw):
    return _u(pass_code="buyer", pass_expires_at=NOW + timedelta(days=1), **kw)


def test_free_without_pass() -> None:
    assert pass_service.effective_tier(_u()) == SubscriptionTier.FREE
    assert not entitlements.has_paid_access(_u())
    assert entitlements.saved_evaluation_limit(_u()) == 0


def test_active_pass_grants_premium() -> None:
    assert pass_service.effective_tier(_with_pass()) == SubscriptionTier.PREMIUM
    assert entitlements.has_paid_access(_with_pass())
    assert entitlements.saved_evaluation_limit(_with_pass()) is None


def test_expired_pass_gives_nothing() -> None:
    user = _u(pass_code="buyer", pass_expires_at=NOW - timedelta(seconds=1))
    assert pass_service.effective_tier(user) == SubscriptionTier.FREE
    assert not pass_service.has_lifetime_pass(user)


def test_lifetime_pass_never_expires() -> None:
    user = _u(pass_code="buyer", pass_expires_at=None)
    assert pass_service.active_pass(user) is THE_PASS
    assert pass_service.has_lifetime_pass(user)
    assert not pass_service.has_lifetime_pass(_with_pass())


def test_naive_expiry_is_treated_as_utc() -> None:
    naive = (NOW + timedelta(hours=1)).replace(tzinfo=None)
    assert pass_service.active_pass(_u(pass_code="buyer", pass_expires_at=naive))


def test_superuser_is_top_tier() -> None:
    admin = _u(is_superuser=True)
    assert pass_service.effective_tier(admin) == SubscriptionTier.ENTERPRISE
    assert entitlements.has_paid_access(admin)


def test_legacy_subscribers_keep_their_tier() -> None:
    for tier in (SubscriptionTier.PREMIUM, SubscriptionTier.ENTERPRISE):
        legacy = _u(subscription_tier=tier)
        assert pass_service.effective_tier(legacy) == tier
        assert entitlements.saved_evaluation_limit(legacy) is None
    # A pass never lowers a legacy enterprise tier.
    both = _with_pass(subscription_tier=SubscriptionTier.ENTERPRISE)
    assert pass_service.effective_tier(both) == SubscriptionTier.ENTERPRISE


def test_unknown_pass_code_is_ignored() -> None:
    assert pass_service.active_pass(_u(pass_code="good", pass_expires_at=None)) is None
    assert get_pass(None) is None
    assert get_pass(PassCode.BUYER) is THE_PASS


def test_catalog_defaults() -> None:
    assert THE_PASS.name == "HeimPath Pass"
    assert THE_PASS.price_eur_cents == 8900
    assert THE_PASS.tier == SubscriptionTier.PREMIUM
    assert THE_PASS.duration_months == 12
    assert "12 months of access, no auto-renewal" in THE_PASS.live_features


@pytest.mark.parametrize("value", [0, -3])
def test_zero_duration_means_lifetime(
    monkeypatch: pytest.MonkeyPatch, value: int
) -> None:
    monkeypatch.setattr(settings, "PASS_DURATION_MONTHS", value)
    assert THE_PASS.duration_months is None
    assert THE_PASS.is_lifetime
    assert "Lifetime access, no renewal" in THE_PASS.live_features


def test_empty_duration_env_means_lifetime(monkeypatch: pytest.MonkeyPatch) -> None:
    # pydantic-settings ignores empty values, so the setting keeps its default.
    monkeypatch.setenv("PASS_DURATION_MONTHS", "")
    assert THE_PASS.is_lifetime


def test_features_list_only_what_the_pass_unlocks(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "FEATURE_CONTRACT_EXPLAINER_ENABLED", False)
    monkeypatch.setattr(settings, "FEATURE_DOCUMENTS_ENABLED", False)
    features = " ".join(THE_PASS.live_features).lower()
    assert "contract" not in features
    assert "translation" not in features
    assert "calculator" not in features  # free tools are not part of the pass


def test_price_lookup(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "STRIPE_PASS_PRICE_ID", "price_pass")
    assert get_pass_for_price("price_pass") is THE_PASS
    assert get_pass_for_price("price_other") is None
    assert get_pass_for_price(None) is None
    monkeypatch.setattr(settings, "STRIPE_PASS_PRICE_ID", None)
    assert get_pass_for_price("price_pass") is None
