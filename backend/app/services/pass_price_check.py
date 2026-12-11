"""Check once that a Stripe pass price matches what we display (#312).

Used for the regular price and for the launch offer price.

The pricing page shows PASS_PRICE_EUR with the VAT_MODE wording; checkout
charges the Stripe price. If they disagree (amount, currency, one-time, or
tax_behavior in "inclusive" mode) the pass is marked unavailable and an
error is logged, so nobody is charged a price we did not show.
"""

import logging
import threading

from app.core.config import settings
from app.services.payment_service import PaymentError, PaymentService

logger = logging.getLogger(__name__)

_lock = threading.Lock()
# price ID -> verdict; only definite answers are cached.
_verdicts: dict[str, bool] = {}


def price_problems(price: dict, expected_cents: int) -> list[str]:
    """What is wrong with the Stripe price, if anything (pure)."""
    problems = []
    if price.get("unit_amount") != expected_cents:
        problems.append(
            f"amount {price.get('unit_amount')} != displayed {expected_cents}"
        )
    if (price.get("currency") or "").lower() != "eur":
        problems.append(f"currency {price.get('currency')!r} is not EUR")
    if price.get("type") not in (None, "one_time"):
        problems.append(f"type {price.get('type')!r} is not one_time")
    if settings.VAT_MODE == "inclusive" and price.get("tax_behavior") != "inclusive":
        problems.append(
            f"tax_behavior {price.get('tax_behavior')!r} is not 'inclusive' "
            "(VAT_MODE=inclusive shows prices incl. VAT)"
        )
    if settings.VAT_MODE == "kleinunternehmer" and settings.STRIPE_AUTOMATIC_TAX:
        problems.append(
            "VAT_MODE=kleinunternehmer but STRIPE_AUTOMATIC_TAX=true: Stripe "
            "would add VAT; set STRIPE_AUTOMATIC_TAX=false"
        )
    return problems


def pass_price_ok(
    payment_service: PaymentService, price_id: str, expected_cents: int
) -> bool:
    """True if the Stripe price matches the displayed price. Cached per ID.

    A Stripe outage answers False for now and is checked again next time.
    """
    with _lock:
        if price_id in _verdicts:
            return _verdicts[price_id]
    try:
        price = payment_service.get_price(price_id)
    except PaymentError:
        logger.warning("could not check pass price %s; pass unavailable", price_id)
        return False
    problems = price_problems(price, expected_cents)
    if problems:
        logger.error(
            "Stripe pass price %s does not match the displayed price: %s. "
            "This price is not sold until the price ID setting "
            "(STRIPE_PASS_PRICE_ID or STRIPE_LAUNCH_PRICE_ID), its display "
            "price (PASS_PRICE_EUR or LAUNCH_OFFER_PRICE_EUR) or VAT_MODE "
            "are fixed.",
            price_id,
            "; ".join(problems),
        )
    with _lock:
        _verdicts[price_id] = not problems
    return not problems


def reset_cache() -> None:
    """Forget cached verdicts (tests, or after changing the price)."""
    with _lock:
        _verdicts.clear()
