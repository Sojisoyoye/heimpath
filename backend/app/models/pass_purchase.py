"""One-time pass purchase ledger (task #312)."""

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import JSONB, UUID

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class PassPurchase(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """One paid (or refunded) one-time pass.

    The ledger is the source of truth for a user's pass. ``user.pass_code`` and
    ``user.pass_expires_at`` are recomputed from it whenever a purchase is
    added, refunded or disputed.

    Rows are kept when the account is deleted (``user_id`` becomes NULL): they
    are payment records needed for bookkeeping and hold no personal data
    beyond pseudonymous Stripe IDs.
    """

    __tablename__ = "pass_purchase"

    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("user.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    pass_code = Column(String(20), nullable=False)
    # NULL = lifetime access (PASS_DURATION_MONTHS=0 at purchase time).
    duration_months = Column(Integer, nullable=True)
    amount_cents = Column(Integer, nullable=False)
    currency = Column(String(3), nullable=False, default="eur")
    stripe_checkout_session_id = Column(String(255), nullable=False, unique=True)
    stripe_payment_intent_id = Column(String(255), nullable=True, index=True)
    purchased_at = Column(DateTime(timezone=True), nullable=False)
    refunded_at = Column(DateTime(timezone=True), nullable=True)
    # Set while a chargeback is open; the window is suspended until it closes.
    disputed_at = Column(DateTime(timezone=True), nullable=True)
    # When the buyer ticked the immediate-start box (BGB §356(4), §357a(2));
    # NULL if not given.
    immediate_start_consent_at = Column(DateTime(timezone=True), nullable=True)
    # When the §312f(3) order confirmation email was sent (claimed atomically).
    confirmation_sent_at = Column(DateTime(timezone=True), nullable=True)
    # Set when the purchase needs the founder's attention, e.g.
    # "duplicate_lifetime": bought while already holding lifetime access, so
    # it should be refunded by hand in Stripe. Listed in the admin API.
    flagged_reason = Column(String(50), nullable=True)
    # When the buyer placed the order (the Stripe checkout session was
    # created), shown as the order date. purchased_at is when the payment was
    # confirmed: the contract is concluded and the withdrawal period starts.
    ordered_at = Column(DateTime(timezone=True), nullable=True)
    # What the pass included when it was bought, for the order confirmation.
    features = Column(JSONB, nullable=True)
    # Confirmation sends queued by the hourly sweep (after the first try).
    confirmation_attempts = Column(
        Integer, nullable=False, default=0, server_default="0"
    )
