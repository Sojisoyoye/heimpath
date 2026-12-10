"""HeimPath Pass lifecycle (task #312): grant, extend, refund, dispute, expire.

The ``pass_purchase`` ledger is the source of truth. After every change the
user's denormalised pass columns are recomputed from it under a row lock, so
entitlement checks stay a cheap attribute read and concurrent webhooks cannot
interleave.

Columns kept on ``user``:
- ``pass_code``: "buyer" while the pass is valid, else None.
- ``pass_expires_at``: when access ends; NULL with a pass_code = lifetime.

Extending: purchases run back to back, so buying again while the pass is
valid extends access from the current end date. A lifetime purchase never
ends. Purchases are stored with their own duration, so changing
``PASS_DURATION_MONTHS`` later never alters what someone already bought.
"""

import logging
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any
from zoneinfo import ZoneInfo

from dateutil.relativedelta import relativedelta
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.passes import PassDefinition, get_pass
from app.models import PassPurchase, SubscriptionTier, User
from app.models.notification import NotificationType

logger = logging.getLogger(__name__)

_BERLIN = ZoneInfo("Europe/Berlin")

_TIER_RANK = {
    SubscriptionTier.FREE.value: 0,
    SubscriptionTier.PREMIUM.value: 1,
    SubscriptionTier.ENTERPRISE.value: 2,
}


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _aware(value: datetime | None) -> datetime | None:
    if value is not None and value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value


# ---------------------------------------------------------------------------
# Entitlement helpers (pure; no DB access)
# ---------------------------------------------------------------------------


def active_pass(user: Any, now: datetime | None = None) -> PassDefinition | None:
    """The pass if it is valid now (lifetime or not yet expired), else None."""
    definition = get_pass(getattr(user, "pass_code", None))
    if definition is None:
        return None
    expires_at = _aware(getattr(user, "pass_expires_at", None))
    if expires_at is None:
        return definition  # lifetime access
    return definition if expires_at > (now or _utcnow()) else None


def has_lifetime_pass(user: Any) -> bool:
    return (
        active_pass(user) is not None and getattr(user, "pass_expires_at", None) is None
    )


def legacy_tier(user: Any) -> SubscriptionTier:
    """The grandfathered subscription tier stored on the user."""
    raw = getattr(user, "subscription_tier", None)
    try:
        return SubscriptionTier(str(getattr(raw, "value", raw) or "free"))
    except ValueError:
        return SubscriptionTier.FREE


def effective_tier(user: Any) -> SubscriptionTier:
    """Highest of: superuser (top tier), legacy subscription, active pass."""
    if getattr(user, "is_superuser", False):
        return SubscriptionTier.ENTERPRISE
    tier = legacy_tier(user)
    definition = active_pass(user)
    if (
        definition is not None
        and _TIER_RANK[definition.tier.value] > _TIER_RANK[tier.value]
    ):
        return definition.tier
    return tier


# ---------------------------------------------------------------------------
# Ledger
# ---------------------------------------------------------------------------


def _windows(
    purchases: list[PassPurchase],
) -> list[tuple[PassPurchase, datetime, datetime | None]]:
    """Access window of every counting purchase: (purchase, start, end).

    Purchases run back to back in purchase order: each starts when it was
    bought or when the previous one ends, whichever is later. End None means
    lifetime; nothing after a lifetime purchase gets a window of its own.
    Refunded purchases and purchases under an open dispute do not count.
    """
    counting = sorted(
        (p for p in purchases if p.refunded_at is None and p.disputed_at is None),
        key=lambda p: _aware(p.purchased_at) or _utcnow(),  # type: ignore[arg-type]
    )
    windows: list[tuple[PassPurchase, datetime, datetime | None]] = []
    cursor: datetime | None = None
    for purchase in counting:
        purchased_at = _aware(purchase.purchased_at)  # type: ignore[arg-type]
        assert purchased_at is not None
        starts_at = max(purchased_at, cursor) if cursor else purchased_at
        if purchase.duration_months is None:
            windows.append((purchase, starts_at, None))
            break  # a lifetime purchase never ends
        cursor = starts_at + relativedelta(months=int(purchase.duration_months))
        windows.append((purchase, starts_at, cursor))
    return windows


def _stack_end(purchases: list[PassPurchase]) -> tuple[bool, datetime | None]:
    """(has any counting purchase, end of access; None end = lifetime)."""
    windows = _windows(purchases)
    if not windows:
        return False, None
    return True, windows[-1][2]


def purchase_window(
    session: Session, purchase: PassPurchase
) -> tuple[datetime, datetime | None]:
    """When this purchase's access starts and ends, with stacking applied.

    For the order confirmation. A purchase without a window of its own (for
    example bought on top of lifetime access) falls back to its own term.
    """
    if purchase.user_id is not None:
        purchases = list(
            session.execute(
                select(PassPurchase).where(PassPurchase.user_id == purchase.user_id)
            ).scalars()
        )
        for candidate, starts_at, ends_at in _windows(purchases):
            if candidate.id == purchase.id:
                return starts_at, ends_at
    starts_at = _aware(purchase.purchased_at) or _utcnow()
    if purchase.duration_months is None:
        return starts_at, None
    return starts_at, starts_at + relativedelta(months=int(purchase.duration_months))


def lock_user(session: Session, user_id: uuid.UUID) -> User | None:
    """Load the user row with SELECT ... FOR UPDATE (fresh values)."""
    return session.execute(
        select(User)
        .where(User.id == user_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    ).scalar_one_or_none()


def recompute_user_pass(
    session: Session, user: User, now: datetime | None = None
) -> None:
    """Rebuild the user's pass columns from the ledger.

    Callers must hold the user's row lock (``lock_user``). Does not commit.
    """
    now = now or _utcnow()
    purchases = list(
        session.execute(
            select(PassPurchase).where(PassPurchase.user_id == user.id)
        ).scalars()
    )
    has_any, ends_at = _stack_end(purchases)
    valid = has_any and (ends_at is None or ends_at > now)

    if _aware(user.pass_expires_at) != ends_at:
        # A new end date deserves a fresh reminder.
        user.pass_reminder_sent_at = None
    user.pass_code = "buyer" if valid else None
    # Keep a past end date for the UI ("ended on ..."); clear when no purchase.
    user.pass_expires_at = ends_at if has_any else None
    session.add(user)


def grant_pass(
    session: Session,
    *,
    user_id: uuid.UUID,
    definition: PassDefinition,
    checkout_session_id: str,
    payment_intent_id: str | None,
    amount_cents: int,
    currency: str,
    purchased_at: datetime | None = None,
    immediate_start_consent_at: datetime | None = None,
    duration_months: int | None | bool = False,
    ordered_at: datetime | None = None,
) -> PassPurchase | None:
    """Record a paid pass and extend the user's access.

    ``duration_months`` is what checkout metadata said the buyer was shown
    (None = lifetime); False means unknown, so the current setting is used.

    A purchase made while the user already holds lifetime access is still
    recorded (the money was taken) but flagged ``duplicate_lifetime`` and
    logged as an error, so the founder can refund it by hand in Stripe.

    If the user was deleted before the webhook arrived, the payment is still
    recorded with ``user_id`` NULL (bookkeeping, AO §147) and logged as an
    error so the founder can refund it.

    Idempotent on the Stripe checkout session ID. Returns the new purchase,
    or None if the session was already recorded. Does not commit.
    """
    user = lock_user(session, user_id)
    existing = session.execute(
        select(PassPurchase).where(
            PassPurchase.stripe_checkout_session_id == checkout_session_id
        )
    ).scalar_one_or_none()
    if existing is not None:
        logger.info("pass already granted for checkout %s", checkout_session_id)
        return None

    months = definition.duration_months if duration_months is False else duration_months
    flagged = None
    if user is None:
        flagged = "user_deleted"
        logger.error(
            "pass paid for deleted user %s (checkout %s): recorded without a "
            "user; refund it manually in Stripe",
            user_id,
            checkout_session_id,
        )
    elif has_lifetime_pass(user):
        flagged = "duplicate_lifetime"
        logger.error(
            "user %s bought a pass while holding lifetime access (checkout %s); "
            "refund it manually in Stripe",
            user.id,
            checkout_session_id,
        )
    purchase = PassPurchase(
        id=uuid.uuid4(),
        user_id=user.id if user is not None else None,
        pass_code=definition.code.value,
        duration_months=months,
        flagged_reason=flagged,
        amount_cents=amount_cents,
        currency=(currency or "eur").lower(),
        stripe_checkout_session_id=checkout_session_id,
        stripe_payment_intent_id=payment_intent_id,
        purchased_at=purchased_at or _utcnow(),
        immediate_start_consent_at=immediate_start_consent_at,
        ordered_at=ordered_at,
        # What the buyer bought, for the order confirmation (§312f(2) BGB).
        features=list(definition.live_features),
    )
    session.add(purchase)
    session.flush()
    if user is not None:
        recompute_user_pass(session, user)
    return purchase


def find_purchase(session: Session, payment_intent_id: str) -> PassPurchase | None:
    """The purchase paid by ``payment_intent_id``, if recorded."""
    return session.execute(
        select(PassPurchase).where(
            PassPurchase.stripe_payment_intent_id == payment_intent_id
        )
    ).scalar_one_or_none()


def claim_confirmation(session: Session, purchase_id: uuid.UUID) -> bool:
    """Atomically mark the order confirmation sent; False if already claimed.

    Commits, so a second worker sees the claim at once.
    """
    claimed = session.execute(
        update(PassPurchase)
        .where(
            PassPurchase.id == purchase_id,
            PassPurchase.confirmation_sent_at.is_(None),
        )
        .values(confirmation_sent_at=_utcnow())
        .returning(PassPurchase.id)
    ).first()
    session.commit()
    return claimed is not None


def release_confirmation(session: Session, purchase_id: uuid.UUID) -> None:
    """Undo a claim after a failed send so a retry can send again. Commits."""
    session.execute(
        update(PassPurchase)
        .where(PassPurchase.id == purchase_id)
        .values(confirmation_sent_at=None)
    )
    session.commit()


def _apply(
    session: Session, payment_intent_id: str, change: str
) -> PassPurchase | None:
    """Lock the owner, change the purchase, recompute. Does not commit."""
    purchase = session.execute(
        select(PassPurchase).where(
            PassPurchase.stripe_payment_intent_id == payment_intent_id
        )
    ).scalar_one_or_none()
    if purchase is None:
        return None
    user = lock_user(session, purchase.user_id) if purchase.user_id else None
    session.refresh(purchase)  # re-read under the user lock
    now = _utcnow()
    if change == "refund":
        purchase.refunded_at = purchase.refunded_at or now
    elif change == "dispute_open":
        purchase.disputed_at = purchase.disputed_at or now
    elif change == "dispute_won":
        purchase.disputed_at = None
    elif change == "dispute_lost":
        # A lost chargeback returns the money: treat it as a refund.
        purchase.disputed_at = None
        purchase.refunded_at = purchase.refunded_at or now
    session.add(purchase)
    session.flush()
    if user is not None:
        recompute_user_pass(session, user, now)
    return purchase


def refund_pass(session: Session, *, payment_intent_id: str) -> PassPurchase | None:
    """End the pass paid by ``payment_intent_id`` (full refund)."""
    return _apply(session, payment_intent_id, "refund")


def suspend_pass_for_dispute(
    session: Session, *, payment_intent_id: str
) -> PassPurchase | None:
    """Suspend the disputed pass while the chargeback is open."""
    return _apply(session, payment_intent_id, "dispute_open")


def close_pass_dispute(
    session: Session, *, payment_intent_id: str, won: bool
) -> PassPurchase | None:
    """Restore the pass if the dispute was won; revoke it if lost."""
    return _apply(session, payment_intent_id, "dispute_won" if won else "dispute_lost")


# ---------------------------------------------------------------------------
# Scheduled job: order confirmations that never went out
# ---------------------------------------------------------------------------

# A confirmation not sent this long after the purchase is re-queued.
CONFIRMATION_GRACE = timedelta(minutes=15)
# Sweeps that may re-queue one confirmation before we give up and alert.
CONFIRMATION_MAX_SWEEPS = 5
# Older purchases are left alone (the alert has fired long before).
CONFIRMATION_SWEEP_WINDOW = timedelta(days=7)


def due_confirmations(
    session: Session, now: datetime | None = None
) -> tuple[list[uuid.UUID], list[uuid.UUID]]:
    """(purchases to re-queue, purchases that just ran out of attempts).

    Matches paid purchases with an owner, not refunded, older than the grace
    period and without a sent confirmation. Each match costs one attempt;
    the purchase that uses up the last attempt is returned as given up (once)
    and logged as an error. Commits.
    """
    now = now or _utcnow()
    rows = session.execute(
        update(PassPurchase)
        .where(
            PassPurchase.confirmation_sent_at.is_(None),
            PassPurchase.refunded_at.is_(None),
            PassPurchase.user_id.is_not(None),
            # Free passes from redeem codes (#320) are not orders: no §312f
            # confirmation is owed for them.
            PassPurchase.amount_cents > 0,
            PassPurchase.purchased_at <= now - CONFIRMATION_GRACE,
            PassPurchase.purchased_at > now - CONFIRMATION_SWEEP_WINDOW,
            PassPurchase.confirmation_attempts <= CONFIRMATION_MAX_SWEEPS,
        )
        .values(confirmation_attempts=PassPurchase.confirmation_attempts + 1)
        .returning(PassPurchase.id, PassPurchase.confirmation_attempts)
    ).all()
    session.commit()
    retry = [
        row.id for row in rows if row.confirmation_attempts <= CONFIRMATION_MAX_SWEEPS
    ]
    given_up = [
        row.id for row in rows if row.confirmation_attempts > CONFIRMATION_MAX_SWEEPS
    ]
    for purchase_id in given_up:
        logger.error(
            "pass confirmation %s still not sent after %d sweeps; send the "
            "§312f(3) confirmation by hand",
            purchase_id,
            CONFIRMATION_MAX_SWEEPS,
        )
    return retry, given_up


# ---------------------------------------------------------------------------
# Scheduled job: expire and remind (lifetime passes are skipped)
# ---------------------------------------------------------------------------


def _claim_reminder(session: Session, user_id: uuid.UUID, now: datetime) -> bool:
    """Atomically mark the reminder sent; False if another run already did."""
    claimed = session.execute(
        update(User)
        .where(User.id == user_id, User.pass_reminder_sent_at.is_(None))  # type: ignore[union-attr]
        .values(pass_reminder_sent_at=now)
        .returning(User.id)
    ).first()
    session.commit()
    return claimed is not None


def process_pass_expiries(session: Session) -> dict[str, int]:
    """Clear expired passes and send one reminder per end date.

    Users with lifetime access (``pass_expires_at`` NULL) never match. Safe to
    run concurrently and repeatedly: expiry takes the row lock (skipping rows
    another run holds) and reminders are claimed with a conditional
    UPDATE ... RETURNING. Commits.
    """
    from app.services import notification_service  # avoid import cycle

    now = _utcnow()
    expired_ids = list(
        session.execute(
            select(User.id).where(
                User.pass_code.is_not(None),  # type: ignore[union-attr]
                User.pass_expires_at.is_not(None),  # type: ignore[union-attr]
                User.pass_expires_at <= now,  # type: ignore[operator]
            )
        ).scalars()
    )
    expired = 0
    for user_id in expired_ids:
        user = session.execute(
            select(User)
            .where(User.id == user_id)
            .with_for_update(skip_locked=True)
            .execution_options(populate_existing=True)
        ).scalar_one_or_none()
        if user is None:
            continue
        recompute_user_pass(session, user, now)
        session.commit()
        expired += 1

    horizon = now + timedelta(days=settings.PASS_EXPIRY_REMINDER_DAYS)
    due = list(
        session.execute(
            select(User.id, User.pass_expires_at).where(
                User.pass_code.is_not(None),  # type: ignore[union-attr]
                User.pass_expires_at > now,  # type: ignore[operator]
                User.pass_expires_at <= horizon,  # type: ignore[operator]
                User.pass_reminder_sent_at.is_(None),  # type: ignore[union-attr]
            )
        ).all()
    )
    reminded = 0
    for user_id, expires_at in due:
        expires_at = _aware(expires_at)
        if expires_at is None or not _claim_reminder(session, user_id, now):
            continue
        ends_local = expires_at.astimezone(_BERLIN)
        try:
            notification_service.create_notification(
                session,
                user_id=user_id,
                type=NotificationType.SUBSCRIPTION_EXPIRING,
                title=f"Your HeimPath Pass ends on {ends_local:%d %B %Y}",
                message=(
                    "Your access ends soon. Your saved data stays in your account. "
                    "Buy the pass again any time; the new period starts when your "
                    "current one ends, so you lose no days."
                ),
                action_url="/settings?tab=plan",
            )
            reminded += 1
        except Exception:
            logger.exception("pass expiry reminder failed for user %s", user_id)
    return {"expired": expired, "reminded": reminded}
