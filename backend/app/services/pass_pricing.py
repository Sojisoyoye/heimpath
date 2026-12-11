"""The pass price checkout charges now, for the pricing page, checkout and emails.

While the launch offer is open (see launch_offer_service) and its Stripe price
matches the launch display price, checkout sells the pass at the launch price;
otherwise at the regular price. Emails that quote the price use the same
decision, so they never show a price other than the one checkout would charge.
"""

import logging
from collections.abc import Callable
from dataclasses import dataclass

from sqlalchemy.orm import Session

from app.core.passes import PassDefinition
from app.services import launch_offer_service
from app.services.pass_price_check import pass_price_ok
from app.services.payment_service import PaymentService, get_payment_service

logger = logging.getLogger(__name__)

PriceCheck = Callable[[PaymentService, str, int], bool]


@dataclass(frozen=True)
class PassPrice:
    """The Stripe price checkout uses now and the amount it must charge."""

    price_id: str | None
    price_eur_cents: int
    # True when this is the launch offer price (already checked with Stripe).
    launch: bool
    offer: launch_offer_service.LaunchOfferStatus


def current_price(
    session: Session,
    payment_service: PaymentService | None,
    definition: PassDefinition,
    price_ok: PriceCheck | None = None,
) -> PassPrice:
    """The launch price while the offer is open and its Stripe price matches,
    otherwise the regular price (whose Stripe check is left to the caller).

    ``price_ok`` checks a Stripe price against a display price; it defaults to
    ``pass_price_check.pass_price_ok``.

    Blocking (database, and Stripe on the first check): call it off the event
    loop from async code.
    """
    check = price_ok or pass_price_ok
    offer = launch_offer_service.get_status(session)
    launch_id = definition.launch_price_id
    if (
        offer.open
        and payment_service is not None
        and launch_id
        and check(payment_service, launch_id, definition.launch_price_eur_cents)
    ):
        return PassPrice(launch_id, definition.launch_price_eur_cents, True, offer)
    return PassPrice(
        definition.stripe_price_id, definition.price_eur_cents, False, offer
    )


def _regular_price(definition: PassDefinition) -> PassPrice:
    offer = launch_offer_service.LaunchOfferStatus(
        configured=False,
        price_eur_cents=definition.launch_price_eur_cents,
        regular_price_eur_cents=definition.price_eur_cents,
        limit=0,
        sold=0,
    )
    return PassPrice(
        definition.stripe_price_id, definition.price_eur_cents, False, offer
    )


def price_for_email(session: Session | None, definition: PassDefinition) -> PassPrice:
    """The price checkout would charge now, for an email that quotes it.

    The regular price without a session or when anything fails, as checkout
    falls back to it: an email never promises less than checkout charges.
    """
    if session is None:
        return _regular_price(definition)
    try:
        return current_price(session, get_payment_service(), definition)
    except Exception:
        logger.exception("could not decide the pass price; emailing the regular one")
        return _regular_price(definition)
