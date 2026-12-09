"""Plan entitlements: what a user's plan unlocks.

Single place to answer "is this a paying user?" so the Buyer Pass (task #312,
one-time 12-month access) can plug in here without touching feature code.
"""

from datetime import datetime, timezone
from typing import Any

from app.core.config import settings
from app.models import SubscriptionTier

PAID_TIERS = {SubscriptionTier.PREMIUM.value, SubscriptionTier.ENTERPRISE.value}


def _tier_value(tier: Any) -> str:
    return str(getattr(tier, "value", tier) or "")


def has_paid_access(user: Any) -> bool:
    """True for superusers, paid subscribers and active Buyer Pass holders."""
    if getattr(user, "is_superuser", False):
        return True
    if _tier_value(getattr(user, "subscription_tier", None)) in PAID_TIERS:
        return True
    # Buyer Pass (#312) — honoured once the column exists.
    pass_expires_at = getattr(user, "buyer_pass_expires_at", None)
    if isinstance(pass_expires_at, datetime):
        if pass_expires_at.tzinfo is None:
            pass_expires_at = pass_expires_at.replace(tzinfo=timezone.utc)
        return pass_expires_at > datetime.now(timezone.utc)
    return False


def saved_evaluation_limit(user: Any) -> int | None:
    """Max saved property evaluations, or None for unlimited."""
    if has_paid_access(user):
        return None
    return settings.FREE_SAVED_EVALUATION_LIMIT
