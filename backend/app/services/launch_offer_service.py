"""Launch offer: the pass at a lower price for the first buyers.

The 12-month pass costs PASS_PRICE_EUR. While the offer runs, checkout sells
it at LAUNCH_OFFER_PRICE_EUR (its own Stripe price, STRIPE_LAUNCH_PRICE_ID)
to the first LAUNCH_OFFER_LIMIT buyers, then the regular price applies again
without a deploy. With STRIPE_LAUNCH_PRICE_ID unset there is no offer.

Sold launch passes are counted from the purchase ledger: paid purchases
(amount_cents > 0, so no redeem-code passes) at exactly the launch amount
that were not fully refunded. A purchase refunded in full frees its place;
a withdrawal settled with a partial, pro-rata refund still counts.

The count is read when the pricing page loads and when checkout starts, not
reserved. Buyers who start checkout while the last places are open can all
pay the launch price, so the offer can end a few sales past the limit. That
is accepted: holding places across an unfinished Stripe checkout would be
more complex than the few extra sales are worth.
"""

from dataclasses import dataclass

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import PassPurchase


@dataclass(frozen=True)
class LaunchOfferStatus:
    """Whether the offer is open and how many places are left."""

    configured: bool
    price_eur_cents: int
    regular_price_eur_cents: int
    limit: int
    sold: int

    @property
    def remaining(self) -> int:
        return max(self.limit - self.sold, 0)

    @property
    def open(self) -> bool:
        """Configured and not sold out (the Stripe price is checked apart)."""
        return self.configured and self.remaining > 0


def launch_price_cents() -> int:
    return int(settings.LAUNCH_OFFER_PRICE_EUR) * 100


def is_configured() -> bool:
    """A launch price is set and there are places to sell."""
    return bool(settings.STRIPE_LAUNCH_PRICE_ID) and settings.LAUNCH_OFFER_LIMIT > 0


def count_sold(session: Session) -> int:
    """Paid, not refunded purchases at the launch price."""
    stmt = select(func.count()).where(
        PassPurchase.amount_cents == launch_price_cents(),
        PassPurchase.amount_cents > 0,
        func.lower(PassPurchase.currency) == "eur",
        PassPurchase.refunded_at.is_(None),
    )
    return int(session.execute(stmt).scalar_one())


def get_status(session: Session) -> LaunchOfferStatus:
    """The offer as it stands now. No query when the offer is not set up."""
    configured = is_configured()
    return LaunchOfferStatus(
        configured=configured,
        price_eur_cents=launch_price_cents(),
        regular_price_eur_cents=int(settings.PASS_PRICE_EUR) * 100,
        limit=max(settings.LAUNCH_OFFER_LIMIT, 0),
        sold=count_sold(session) if configured else 0,
    )
