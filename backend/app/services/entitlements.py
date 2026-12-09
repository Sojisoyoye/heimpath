"""Plan entitlements: what a user's plan unlocks.

HeimPath sells one product: the Buyer Pass, a one-time payment for 12 months
of access (task #312). Legacy PREMIUM/ENTERPRISE subscribers are
grandfathered and keep full access. There is no free account tier for the
evaluation tool (FREE_SAVED_EVALUATION_LIMIT defaults to 0); the public
/tools calculators stay free and are not gated here.
"""

from datetime import datetime, timezone
from typing import Any

from app.core.config import settings
from app.models import SubscriptionTier

PAID_TIERS = {SubscriptionTier.PREMIUM.value, SubscriptionTier.ENTERPRISE.value}


def _tier_value(tier: Any) -> str:
    return str(getattr(tier, "value", tier) or "")


def _aware(value: datetime) -> datetime:
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def buyer_pass_active(
    buyer_pass_expires_at: datetime | None, now: datetime | None = None
) -> bool:
    """True while a Buyer Pass expiry lies in the future."""
    if not isinstance(buyer_pass_expires_at, datetime):
        return False
    return _aware(buyer_pass_expires_at) > (now or datetime.now(timezone.utc))


def paid_access(
    *,
    is_superuser: bool,
    tier: Any,
    buyer_pass_expires_at: datetime | None,
) -> bool:
    """Pure entitlement check shared by the API and UserPublic."""
    if is_superuser:
        return True
    if _tier_value(tier) in PAID_TIERS:
        return True
    return buyer_pass_active(buyer_pass_expires_at)


def has_paid_access(user: Any) -> bool:
    """True for superusers, legacy paid subscribers and active Buyer Pass holders."""
    return paid_access(
        is_superuser=bool(getattr(user, "is_superuser", False)),
        tier=getattr(user, "subscription_tier", None),
        buyer_pass_expires_at=getattr(user, "buyer_pass_expires_at", None),
    )


def saved_evaluation_limit(user: Any) -> int | None:
    """Max saved property evaluations, or None for unlimited."""
    if has_paid_access(user):
        return None
    return settings.FREE_SAVED_EVALUATION_LIMIT
