"""Plan entitlements: what a user's plan unlocks.

Single place to answer "is this a paying user?". A user is paid through the
one-time HeimPath Pass (task #312), a grandfathered legacy subscription, or
as a superuser; feature code should ask here rather than read
``subscription_tier`` directly.
"""

from typing import Any

from app.core.config import settings
from app.models import SubscriptionTier
from app.services.pass_service import effective_tier

PAID_TIERS = {SubscriptionTier.PREMIUM, SubscriptionTier.ENTERPRISE}


def has_paid_access(user: Any) -> bool:
    """True for superusers, active pass holders and legacy paid subscribers."""
    return effective_tier(user) in PAID_TIERS


def saved_evaluation_limit(user: Any) -> int | None:
    """Max saved property evaluations, or None for unlimited."""
    if has_paid_access(user):
        return None
    return settings.FREE_SAVED_EVALUATION_LIMIT
