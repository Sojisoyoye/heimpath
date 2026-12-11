"""The HeimPath Pass: a single one-time purchase (task #312).

HeimPath sells one pass instead of recurring subscriptions. This module is
the single source of truth for what it costs, how long it lasts and what it
unlocks; the API serves it to the pricing page, checkout reads it and
entitlements read it.

Duration is a setting: ``PASS_DURATION_MONTHS`` (default 12). 0 or empty
means lifetime access, so the founder can switch modes without code changes.
"""

import os
from dataclasses import dataclass
from enum import Enum

from app.core.config import settings
from app.models import SubscriptionTier


class PassCode(str, Enum):
    """Identifier of the pass (kept as an enum so the API schema is explicit)."""

    BUYER = "buyer"


def pass_duration_months() -> int | None:
    """Months of access per purchase, or None for lifetime access.

    ``PASS_DURATION_MONTHS=0`` or an empty value means lifetime. The empty
    check reads the environment directly because settings ignore empty values.
    """
    if os.environ.get("PASS_DURATION_MONTHS", None) == "":
        return None
    months = settings.PASS_DURATION_MONTHS
    return months if months and months > 0 else None


@dataclass(frozen=True)
class PassDefinition:
    """What the pass costs and unlocks."""

    code: PassCode
    name: str
    tagline: str
    tier: SubscriptionTier

    @property
    def price_eur_cents(self) -> int:
        """Display price. The charged amount is the Stripe price's."""
        return int(settings.PASS_PRICE_EUR) * 100

    @property
    def duration_months(self) -> int | None:
        return pass_duration_months()

    @property
    def is_lifetime(self) -> bool:
        return self.duration_months is None

    @property
    def stripe_price_id(self) -> str | None:
        return settings.STRIPE_PASS_PRICE_ID

    @property
    def launch_price_id(self) -> str | None:
        """The launch offer's Stripe price, sold as the same pass."""
        return settings.STRIPE_LAUNCH_PRICE_ID

    @property
    def launch_price_eur_cents(self) -> int:
        """Display price while the launch offer runs."""
        return int(settings.LAUNCH_OFFER_PRICE_EUR) * 100

    @property
    def live_features(self) -> list[str]:
        """Only what the pass actually unlocks (UWG §5): no free features."""
        features = [
            "Full evaluation: multi-year model, all red flags, PDF and exposé email",
            "Save and share evaluations",
            "AI listing import",
            "Personalised buying journey and checklists",
        ]
        if settings.FEATURE_CONTRACT_EXPLAINER_ENABLED:
            features.append("Full contract explainer: every clause")
        if settings.FEATURE_DOCUMENTS_ENABLED:
            features.append("Document translation up to 20 pages")
        months = self.duration_months
        features.append(
            "Lifetime access, no renewal"
            if months is None
            else f"{months} months of access, no auto-renewal"
        )
        return features


# Shown next to every price, chosen by VAT_MODE. Keep in sync with
# pass.vatNotes in frontend/src/common/constants/marketing.json (a backend
# test checks this).
VAT_NOTES: dict[str, str] = {
    "inclusive": "incl. VAT",
    "kleinunternehmer": "no VAT is charged under §19 UStG (small business)",
}


def vat_note() -> str:
    """The VAT wording for the configured VAT_MODE."""
    return VAT_NOTES[settings.VAT_MODE]


def seller_details() -> dict[str, str]:
    """Seller name, address and email as printed in the terms and emails.

    One source for the /terms page (via /subscriptions/passes) and the order
    confirmation, from the LEGAL_ENTITY_* settings.
    """
    return {
        "name": settings.LEGAL_ENTITY_NAME,
        "address": settings.LEGAL_ENTITY_ADDRESS,
        "email": settings.CONTACT_EMAIL,
    }


# Exact wording of the checkout consent box (BGB §356(4), §357a(2)): the pass
# is a digital service. Keep in sync with the frontend (PassCard) and the
# confirmation email. TODO(legal-review): counsel to confirm before launch.
IMMEDIATE_START_CONSENT_TEXT = (
    "I want my HeimPath Pass to start immediately. If I withdraw within "
    "14 days, I'll pay a pro-rata amount for the time used."
)


def parse_duration_months(raw: object) -> int | None | bool:
    """Duration from server-set checkout metadata.

    Returns months, None for lifetime ("lifetime" or "0"), or False when the
    value is missing or malformed (callers then fall back to settings).
    """
    if raw is None or raw == "":
        return False
    text = str(raw).strip().lower()
    if text in ("lifetime", "0"):
        return None
    try:
        months = int(text)
    except ValueError:
        return False
    return months if months > 0 else None


THE_PASS = PassDefinition(
    code=PassCode.BUYER,
    name="HeimPath Pass",
    tagline="Full evaluations and a buying plan for your whole purchase.",
    tier=SubscriptionTier.PREMIUM,
)


def get_pass(code: str | PassCode | None) -> PassDefinition | None:
    """Look up the pass by code; None for unknown or empty codes."""
    return THE_PASS if code and str(getattr(code, "value", code)) == "buyer" else None


def get_pass_for_price(price_id: str | None) -> PassDefinition | None:
    """The pass if ``price_id`` is one of its Stripe prices (verified server-side).

    The launch offer price sells the same pass, so it is recognised too.
    """
    if price_id and price_id in (THE_PASS.stripe_price_id, THE_PASS.launch_price_id):
        return THE_PASS
    return None
