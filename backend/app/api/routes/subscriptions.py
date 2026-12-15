"""Plans and payments API endpoints.

HeimPath sells one-time passes (task #312); recurring subscriptions are no
longer sold. Provides:
- The public pass catalog and one-time pass checkout
- Customer portal and cancellation for grandfathered subscribers
- Stripe webhook processing for passes, refunds and legacy subscriptions
"""

import logging
import uuid as _uuid
from datetime import datetime, timedelta, timezone
from typing import Any
from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response, status
from pydantic import BaseModel, HttpUrl
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select
from starlette.concurrency import run_in_threadpool

from app.api.deps import CurrentUser, SessionDep, get_db
from app.core.config import settings
from app.core.passes import (
    THE_PASS,
    PassCode,
    PassDefinition,
    get_pass,
    get_pass_for_price,
    parse_duration_months,
    seller_details,
    vat_note,
)
from app.models import PassPurchase, ProcessedWebhookEvent, SubscriptionTier, User
from app.services import (
    pass_code_service,
    pass_pricing,
    pass_service,
    rate_limit_service,
)
from app.services.pass_price_check import pass_price_ok
from app.services.pass_pricing import PassPrice
from app.services.payment_service import (
    CustomerNotFoundError,
    PaymentError,
    PaymentService,
    StripeTaxNotActiveError,
    SubscriptionError,
    WebhookEvent,
    WebhookEventType,
    WebhookVerificationError,
    get_payment_service,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/subscriptions", tags=["subscriptions"])


# Request/Response Schemas


class CreateCheckoutRequest(BaseModel):
    """Request to create a checkout session."""

    tier: SubscriptionTier
    success_url: HttpUrl
    cancel_url: HttpUrl


class CheckoutResponse(BaseModel):
    """Response with checkout session details."""

    session_id: str
    url: str


class PortalRequest(BaseModel):
    """Request to create a customer portal session."""

    return_url: HttpUrl


class PortalResponse(BaseModel):
    """Response with portal session URL."""

    url: str


class SubscriptionResponse(BaseModel):
    """Current plan status: effective tier plus pass and legacy subscription."""

    tier: SubscriptionTier
    stripe_customer_id: str | None = None
    status: str | None = None
    pass_code: PassCode | None = None
    pass_name: str | None = None
    # When access ends; None with a pass_code means lifetime access.
    pass_expires_at: datetime | None = None
    pass_lifetime: bool = False
    has_legacy_subscription: bool = False


class LaunchOfferResponse(BaseModel):
    """The launch offer: a lower price for the first buyers, then the regular one."""

    # True while checkout sells the pass at the launch price.
    active: bool
    price_eur_cents: int
    regular_price_eur_cents: int
    # How many buyers get the launch price in total, and how many places are left.
    limit: int
    remaining: int


class PassResponse(BaseModel):
    """One purchasable pass, as shown on the pricing page."""

    code: PassCode
    name: str
    tagline: str
    # What checkout charges now: the launch price while the offer is active.
    price_eur_cents: int
    currency: str = "eur"
    # Months of access per purchase; None means lifetime access.
    duration_months: int | None
    lifetime: bool
    tier: SubscriptionTier
    features: list[str]
    available: bool
    # Shown next to every price ("incl. VAT" or the §19 UStG note).
    vat_note: str
    # None when no launch offer is set up (STRIPE_LAUNCH_PRICE_ID unset).
    launch_offer: LaunchOfferResponse | None = None


class SellerResponse(BaseModel):
    """Seller details for the terms page (same values as the order email)."""

    name: str
    address: str
    email: str


class PassCatalogResponse(BaseModel):
    """The passes on sale (currently the single HeimPath Pass)."""

    data: list[PassResponse]
    seller: SellerResponse


class CreatePassCheckoutRequest(BaseModel):
    """Request to buy the one-time pass."""

    pass_code: PassCode = PassCode.BUYER
    # BGB §356(4), §357a(2): the buyer asks for immediate start and accepts
    # paying pro rata for the time used if they withdraw. Required.
    immediate_start_consent: bool = False
    success_url: HttpUrl
    cancel_url: HttpUrl


class WebhookResponse(BaseModel):
    """Webhook processing response."""

    received: bool


# Endpoints


def _has_legacy_subscription(user: User) -> bool:
    """A grandfathered recurring subscription is still running."""
    return bool(user.stripe_subscription_id) and (
        user.subscription_tier != SubscriptionTier.FREE
    )


def _same_origin_as_frontend(url: HttpUrl) -> bool:
    """True if ``url`` points at our own frontend (no open redirect via Stripe)."""
    allowed = {
        (urlsplit(origin).scheme, urlsplit(origin).netloc)
        for origin in settings.all_cors_origins
    }
    parts = urlsplit(str(url))
    return (parts.scheme, parts.netloc) in allowed


def _current_price(
    session: Session,
    payment_service: PaymentService | None,
    definition: PassDefinition,
) -> PassPrice:
    """What checkout sells now (see pass_pricing.current_price). Blocking."""
    return pass_pricing.current_price(
        session, payment_service, definition, price_ok=pass_price_ok
    )


def _launch_offer_response(price: PassPrice) -> LaunchOfferResponse | None:
    offer = price.offer
    if not offer.configured:
        return None
    return LaunchOfferResponse(
        active=price.launch,
        price_eur_cents=offer.price_eur_cents,
        regular_price_eur_cents=offer.regular_price_eur_cents,
        limit=offer.limit,
        remaining=offer.remaining,
    )


@router.get("/passes", response_model=PassCatalogResponse)
def list_passes(session: SessionDep, http_response: Response) -> PassCatalogResponse:
    """
    List the one-time pass for the pricing page. Public; no login needed.

    ``price_eur_cents`` is what checkout charges now: the launch price while
    the launch offer is active (see ``launch_offer``), else the regular price.
    ``available`` is false when the pass has no Stripe price configured, or
    when the Stripe price does not match the displayed price (checked once,
    see pass_price_check), so the page never offers a broken checkout.
    """
    http_response.headers["Cache-Control"] = "public, max-age=60"
    payment_service = get_payment_service()
    passes = [THE_PASS]

    def available(price: PassPrice) -> bool:
        if price.launch:
            return True
        if payment_service is None or not price.price_id:
            return False
        return pass_price_ok(payment_service, price.price_id, price.price_eur_cents)

    def response(p: PassDefinition) -> PassResponse:
        price = _current_price(session, payment_service, p)
        return PassResponse(
            code=p.code,
            name=p.name,
            tagline=p.tagline,
            price_eur_cents=price.price_eur_cents,
            duration_months=p.duration_months,
            lifetime=p.is_lifetime,
            tier=p.tier,
            features=p.live_features,
            available=available(price),
            vat_note=vat_note(),
            launch_offer=_launch_offer_response(price),
        )

    return PassCatalogResponse(
        data=[response(p) for p in passes],
        seller=SellerResponse(**seller_details()),
    )


@router.get("/current", response_model=SubscriptionResponse)
def get_current_subscription(
    current_user: CurrentUser,
) -> SubscriptionResponse:
    """
    Get the current user's plan: effective tier, pass and legacy subscription.
    """
    tier = pass_service.effective_tier(current_user)
    active = pass_service.active_pass(current_user)
    has_legacy = _has_legacy_subscription(current_user)
    return SubscriptionResponse(
        tier=tier,
        stripe_customer_id=current_user.stripe_customer_id,
        status="active" if tier != SubscriptionTier.FREE else None,
        pass_code=active.code if active else None,
        pass_name=active.name if active else None,
        pass_expires_at=current_user.pass_expires_at,
        pass_lifetime=active is not None and current_user.pass_expires_at is None,
        has_legacy_subscription=has_legacy,
    )


@router.post("/passes/checkout", response_model=CheckoutResponse)
async def create_pass_checkout_session(
    request: CreatePassCheckoutRequest,
    current_user: CurrentUser,
    session: SessionDep,
) -> CheckoutResponse:
    """
    Start a Stripe checkout for a one-time pass.

    Buying while a pass is active extends access from the current end date.
    Holders of lifetime access cannot buy again (409). The pass is granted by
    the webhook, not by this call.
    """
    payment_service = get_payment_service()
    if payment_service is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Payment service is not configured",
        )

    definition = get_pass(request.pass_code)
    if definition is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="This pass is not on sale",
        )
    # The launch price while the offer is open, else the regular price. The
    # count and the first price check are blocking: keep them off the loop.
    price = await run_in_threadpool(
        _current_price, session, payment_service, definition
    )
    price_id = price.price_id
    if not price_id or not (
        price.launch
        or await run_in_threadpool(
            pass_price_ok, payment_service, price_id, price.price_eur_cents
        )
    ):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="This pass is not available for purchase yet",
        )

    if _has_legacy_subscription(current_user):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "You still have a monthly subscription. Cancel it in "
                "Manage subscription first, then buy a pass when it has ended."
            ),
        )

    if not request.immediate_start_consent:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=(
                "Please confirm that you want the pass to start immediately "
                "and that a withdrawal within 14 days costs a pro-rata amount "
                "for the time used."
            ),
        )

    if pass_service.has_lifetime_pass(current_user):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You already have lifetime access.",
        )

    if not (
        _same_origin_as_frontend(request.success_url)
        and _same_origin_as_frontend(request.cancel_url)
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Redirect URLs must point to the HeimPath app",
        )

    try:
        result = await payment_service.create_pass_checkout_session(
            user_id=current_user.id,
            email=current_user.email,
            price_id=price_id,
            pass_code=definition.code.value,
            success_url=str(request.success_url),
            cancel_url=str(request.cancel_url),
            stripe_customer_id=current_user.stripe_customer_id,
            immediate_start_consent_at=datetime.now(timezone.utc),
            duration_months=definition.duration_months,
        )
    except StripeTaxNotActiveError:
        # Already logged with the fix (activate Stripe Tax or turn it off).
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Checkout is temporarily unavailable. Please try again later.",
        )
    except PaymentError:
        logger.exception("pass checkout failed for user %s", current_user.id)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not start checkout. Please try again.",
        )
    if result.customer_id and result.customer_id != current_user.stripe_customer_id:
        # Keep the Stripe customer so a second checkout does not create another.
        await run_in_threadpool(
            _save_stripe_customer_id, session, current_user, result.customer_id
        )
    return CheckoutResponse(session_id=result.session_id, url=result.url)


def _save_stripe_customer_id(session: Session, user: User, customer_id: str) -> None:
    """Persist a newly created Stripe customer ID on the user record."""
    user.stripe_customer_id = customer_id
    session.add(user)
    session.commit()


class RedeemCodeRequest(BaseModel):
    """A pass redeem code as the user typed it."""

    code: str


class RedeemCodeResponse(BaseModel):
    """Result of a successful redemption."""

    duration_months: int
    pass_expires_at: datetime | None


@router.post("/passes/redeem", response_model=RedeemCodeResponse)
def redeem_pass_code(
    request: RedeemCodeRequest,
    current_user: CurrentUser,
    session: SessionDep,
) -> RedeemCodeResponse:
    """
    Redeem an admin-issued code for a free pass (task #320).

    The free months stack with any paid pass. Errors carry a stable ``code``:
    ``code_invalid`` (400), ``already_redeemed`` (409), ``lifetime_pass`` (409),
    and 429 when too many attempts were made.
    """
    info = rate_limit_service.record_pass_code_attempt(str(current_user.id))
    if info.is_locked:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={
                "code": "too_many_attempts",
                "message": "Too many attempts. Please try again in an hour.",
            },
            headers={
                "Retry-After": str(
                    rate_limit_service.retry_after_seconds(
                        info, rate_limit_service.PASS_CODE_REDEEM_LOCKOUT
                    )
                )
            },
        )
    if not request.code.strip() or len(request.code) > 64:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "code_invalid", "message": "This code is not valid."},
        )
    try:
        result = pass_code_service.redeem_code(
            session, user_id=current_user.id, raw_code=request.code
        )
    except pass_code_service.RedeemError as exc:
        status_code = (
            status.HTTP_400_BAD_REQUEST
            if exc.code == "code_invalid"
            else status.HTTP_409_CONFLICT
        )
        raise HTTPException(
            status_code=status_code,
            detail={"code": exc.code, "message": exc.message},
        ) from exc
    return RedeemCodeResponse(
        duration_months=result.duration_months,
        pass_expires_at=result.pass_expires_at,
    )


@router.post("/checkout", response_model=CheckoutResponse, deprecated=True)
def create_checkout_session(
    _request: CreateCheckoutRequest,
    _current_user: CurrentUser,
) -> CheckoutResponse:
    """
    Retired: recurring subscriptions are no longer sold (task #312).

    Existing subscribers keep their plan and can manage it via ``/portal``.
    New buyers use ``POST /subscriptions/passes/checkout``.
    """
    raise HTTPException(
        status_code=status.HTTP_410_GONE,
        detail=(
            "Subscriptions are no longer sold. "
            "Buy a one-time pass via /subscriptions/passes/checkout."
        ),
    )


def _parse_consent(metadata: dict) -> datetime | None:
    """The immediate-start consent time set by our own checkout call."""
    raw = metadata.get("immediate_start_consent_at")
    try:
        return datetime.fromisoformat(str(raw)) if raw else None
    except ValueError:
        logger.warning("ignoring malformed consent timestamp %r", raw)
        return None


class _RetryLater(Exception):
    """The event arrived before the state it refers to: let Stripe retry."""


# Events older than this are recorded even when they match nothing, so a
# truly orphaned event does not retry for Stripe's full 3-day window.
_UNMATCHED_EVENT_MAX_AGE = timedelta(days=3)


def _unmatched(event: Any, reason: str) -> None:
    """Raise _RetryLater for a recent event; log and accept an old one."""
    try:
        created = datetime.fromtimestamp(int(event["created"]), tz=timezone.utc)
    except (KeyError, TypeError, ValueError):
        created = datetime.now(timezone.utc)
    if datetime.now(timezone.utc) - created > _UNMATCHED_EVENT_MAX_AGE:
        logger.warning("giving up on stripe event %s: %s", event["id"], reason)
        return
    raise _RetryLater(reason)


def _unmatched_payment(
    event: Any,
    payment_service: PaymentService,
    webhook_event: WebhookEvent,
    reason: str,
) -> None:
    """A refund or dispute matched no recorded pass purchase.

    The PaymentIntent's metadata decides: with our ``pass_code`` it is a pass
    payment we have not recorded yet, so it is retried; without it (legacy
    subscription invoices, other payments) it is acknowledged. If Stripe
    cannot be asked, an invoice charge is acknowledged (passes never have an
    invoice before payment) and anything else is retried.
    """
    intent = webhook_event.payment_intent_id
    if not intent:
        logger.info("%s: no payment intent, not a pass; acknowledged", reason)
        return
    try:
        metadata = payment_service.get_payment_intent_metadata(intent)
    except PaymentError as e:
        if webhook_event.invoice_id:
            logger.info("%s: invoice charge, not a pass; acknowledged", reason)
            return
        raise _RetryLater(f"{reason}; payment intent lookup failed") from e
    if not metadata.get("pass_code"):
        logger.info("%s: payment intent is not a pass; acknowledged", reason)
        return
    _unmatched(event, reason)


def _grant_pass_from_checkout(
    session: Session,
    payment_service: PaymentService,
    checkout_id: str,
    webhook_event: WebhookEvent,
) -> PassPurchase | None:
    """Grant the pass paid for in a completed one-time checkout session.

    Returns the new purchase (None if nothing was recorded). Raises
    PaymentError when Stripe cannot confirm the price: the caller must then
    answer 5xx without recording the event, so Stripe retries. Only a
    confirmed non-pass price (or bad metadata) is acknowledged and dropped.
    """
    if webhook_event.payment_status != "paid":
        # Delayed methods (e.g. SEPA) finish via async_payment_succeeded.
        logger.info(
            "pass checkout %s not paid yet (%s)",
            checkout_id,
            webhook_event.payment_status,
        )
        return None

    user_id = webhook_event.metadata.get("user_id")
    try:
        user_uuid = _uuid.UUID(str(user_id))
    except ValueError:
        logger.error("pass checkout %s: invalid user_id in metadata", checkout_id)
        return None

    # Trust only the verified line-item price, never metadata.
    price_id = payment_service.get_checkout_price_id(checkout_id)
    definition = get_pass_for_price(price_id)
    if definition is None:
        logger.error(
            "pass checkout %s: price %s is not a pass price", checkout_id, price_id
        )
        return None

    purchase = pass_service.grant_pass(
        session,
        user_id=user_uuid,
        definition=definition,
        checkout_session_id=checkout_id,
        payment_intent_id=webhook_event.payment_intent_id,
        amount_cents=webhook_event.amount_total or definition.price_eur_cents,
        currency=webhook_event.currency or "eur",
        purchased_at=datetime.now(timezone.utc),
        # Displayed order date; the withdrawal period runs from purchased_at.
        ordered_at=webhook_event.created_at,
        immediate_start_consent_at=_parse_consent(webhook_event.metadata),
        # What the buyer was shown at checkout (server-set metadata).
        duration_months=parse_duration_months(
            webhook_event.metadata.get("duration_months")
        ),
    )
    if purchase is not None and webhook_event.customer_id:
        user = session.get(User, user_uuid)
        if user is not None and not user.stripe_customer_id:
            user.stripe_customer_id = webhook_event.customer_id
            session.add(user)
    return purchase


def _handle_dispute_closed(
    session: Session,
    payment_service: PaymentService,
    event: Any,
    webhook_event: WebhookEvent,
    intent: str,
    status_: str,
) -> None:
    """won / warning_closed restore, lost revokes, anything else is ignored."""
    if status_ not in ("won", "warning_closed", "lost"):
        logger.info("dispute for %s closed with status %s: ignored", intent, status_)
        return
    purchase = pass_service.find_purchase(session, intent)
    if purchase is None:
        _unmatched_payment(
            event,
            payment_service,
            webhook_event,
            f"dispute.closed for {intent} matches no purchase",
        )
        return
    if status_ == "lost":
        pass_service.close_pass_dispute(session, payment_intent_id=intent, won=False)
    elif purchase.disputed_at is not None:
        pass_service.close_pass_dispute(session, payment_intent_id=intent, won=True)
    elif status_ == "won":
        # Won but never suspended: dispute.created may still be on its way.
        _unmatched(event, f"dispute.closed (won) for {intent} has no suspension")
    # warning_closed without a suspension: an inquiry we never acted on.


_OPEN_DISPUTE_STATUSES = frozenset({"needs_response", "under_review"})


def _dispute_still_open(payment_service: PaymentService, event: Any) -> bool:
    """True if Stripe reports the event's dispute as open now.

    Raises _RetryLater when Stripe cannot be asked, so the event is retried.
    """
    dispute_id = event["data"]["object"].get("id")
    if not dispute_id:
        return True
    try:
        current = payment_service.get_dispute_status(dispute_id)
    except PaymentError as e:
        raise _RetryLater(f"dispute {dispute_id}: {e}") from e
    if current not in _OPEN_DISPUTE_STATUSES:
        logger.info("dispute %s is %s now: update ignored", dispute_id, current)
        return False
    return True


def _handle_pass_event(
    session: Session,
    payment_service: PaymentService,
    event: Any,
    webhook_event: WebhookEvent,
) -> tuple[bool, PassPurchase | None, _uuid.UUID | None]:
    """Apply a pass-related event.

    Returns (handled, new purchase, user to tell that a delayed payment
    failed). Raises _RetryLater when the event refers to a pass purchase we
    have not recorded yet.
    """
    event_type = webhook_event.event_type
    intent = webhook_event.payment_intent_id
    dispute_status = webhook_event.dispute_status or ""
    if (
        event_type
        in (
            WebhookEventType.CHECKOUT_COMPLETED.value,
            WebhookEventType.CHECKOUT_ASYNC_PAYMENT_SUCCEEDED.value,
        )
        and webhook_event.mode == "payment"
    ):
        purchase = _grant_pass_from_checkout(
            session, payment_service, event["data"]["object"]["id"], webhook_event
        )
        return True, purchase, None
    if (
        event_type == WebhookEventType.CHECKOUT_ASYNC_PAYMENT_FAILED.value
        and webhook_event.mode == "payment"
    ):
        # A delayed payment (e.g. SEPA) bounced: no pass, tell the buyer.
        try:
            return True, None, _uuid.UUID(str(webhook_event.metadata.get("user_id")))
        except ValueError:
            logger.error("async payment failed: invalid user_id in metadata")
            return True, None, None
    if event_type == WebhookEventType.CHARGE_REFUNDED.value:
        # Only a full refund ends the pass; partial refunds (e.g. the pro-rata
        # refund after a withdrawal) are applied by hand and do not revoke.
        if webhook_event.fully_refunded and intent:
            if pass_service.refund_pass(session, payment_intent_id=intent) is None:
                _unmatched_payment(
                    event,
                    payment_service,
                    webhook_event,
                    f"charge.refunded for {intent} matches no pass",
                )
    elif event_type in (
        WebhookEventType.CHARGE_DISPUTE_CREATED.value,
        WebhookEventType.CHARGE_DISPUTE_UPDATED.value,
    ):
        # warning_* statuses are inquiries, not chargebacks: keep access. An
        # inquiry that escalates arrives as dispute.updated (needs_response).
        escalated = (
            event_type == WebhookEventType.CHARGE_DISPUTE_CREATED.value
            and not dispute_status.startswith("warning_")
        ) or dispute_status == "needs_response"
        if escalated and event_type == WebhookEventType.CHARGE_DISPUTE_UPDATED.value:
            # An update can arrive after the dispute closed: act only if
            # Stripe still has it open.
            escalated = _dispute_still_open(payment_service, event)
        if intent and escalated:
            found = pass_service.suspend_pass_for_dispute(
                session, payment_intent_id=intent
            )
            if found is None:
                _unmatched_payment(
                    event,
                    payment_service,
                    webhook_event,
                    f"{event_type} for {intent} matches no pass",
                )
    elif event_type == WebhookEventType.CHARGE_DISPUTE_CLOSED.value:
        if intent:
            _handle_dispute_closed(
                session, payment_service, event, webhook_event, intent, dispute_status
            )
    else:
        return False, None, None
    return True, None, None


@router.post("/portal", response_model=PortalResponse)
async def create_portal_session(
    request: PortalRequest,
    current_user: CurrentUser,
) -> PortalResponse:
    """
    Create a Stripe customer portal session.

    The portal allows users to manage their subscription, update payment
    methods, view invoices, and cancel their subscription.
    """
    payment_service = get_payment_service()
    if payment_service is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Payment service is not configured",
        )

    stripe_customer_id = current_user.stripe_customer_id
    if not stripe_customer_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active subscription found",
        )

    try:
        result = await payment_service.create_portal_session(
            stripe_customer_id=stripe_customer_id,
            return_url=str(request.return_url),
        )
        return PortalResponse(url=result.url)
    except CustomerNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found in payment system",
        )


@router.post("/webhook", response_model=WebhookResponse)
async def handle_webhook(
    request: Request,
    session: Session = Depends(get_db),
    stripe_signature: str = Header(alias="Stripe-Signature"),
) -> WebhookResponse:
    """
    Handle Stripe webhook events.

    This endpoint receives events from Stripe about subscription changes
    and updates user subscription tiers accordingly.

    Events handled:
    - checkout.session.completed (mode=payment) and
      checkout.session.async_payment_succeeded: grant a one-time pass
    - charge.refunded: revoke a fully refunded pass
    - checkout.session.async_payment_failed: email the buyer
    - charge.dispute.created / .updated / .closed: suspend (not for
      inquiries until they escalate), then restore or revoke
    - checkout.session.completed (mode=subscription): legacy subscription
    - customer.subscription.updated: Update tier on subscription changes
    - customer.subscription.deleted: Downgrade to free on cancellation
    """
    payment_service = get_payment_service()
    if payment_service is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Payment service is not configured",
        )

    # Get raw body for signature verification
    payload = await request.body()
    return await run_in_threadpool(
        _process_webhook_event, session, payment_service, payload, stripe_signature
    )


def _handle_legacy_checkout_completed(
    session: Session,
    payment_service: PaymentService,
    event: dict[str, Any],
    webhook_event: Any,
    stripe_event_id: str,
) -> bool:
    """Process a legacy subscription checkout.session.completed event.

    Returns False when the event should short-circuit without recording it.
    """
    # Legacy subscription purchased — derive tier from price_id, not metadata,
    # to prevent tier elevation via attacker-controlled metadata values.
    user_id = webhook_event.metadata.get("user_id")
    if not user_id:
        return True

    session_id = event["data"]["object"]["id"]
    try:
        user_uuid = _uuid.UUID(user_id)
    except ValueError:
        logger.warning(
            "checkout.session.completed: invalid user_id %s in session %s",
            user_id,
            session_id,
        )
        return False

    try:
        price_id = payment_service.get_checkout_price_id(session_id)
    except PaymentError:
        session.rollback()
        logger.exception("stripe lookup failed for event %s", stripe_event_id)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Payment provider unavailable; please retry",
        )
    if price_id is None:
        logger.warning(
            "checkout.session.completed: no line items for session %s",
            session_id,
        )
        return False

    tier = payment_service.get_tier_for_price(price_id)
    if tier == SubscriptionTier.FREE:
        logger.warning(
            "checkout.session.completed: unknown price_id %s for session %s",
            price_id,
            session_id,
        )
        return False

    user = session.exec(select(User).where(User.id == user_uuid)).first()
    if user:
        user.subscription_tier = tier
        user.stripe_customer_id = webhook_event.customer_id
        user.stripe_subscription_id = webhook_event.subscription_id
        session.add(user)
    return True


def _handle_subscription_updated(
    session: Session,
    payment_service: PaymentService,
    webhook_event: Any,
) -> None:
    """Subscription plan changed — update tier and subscription ID from price_id."""
    if not webhook_event.customer_id or not webhook_event.price_id:
        return
    user = session.exec(
        select(User).where(User.stripe_customer_id == webhook_event.customer_id)
    ).first()
    if not user:
        return
    user.subscription_tier = payment_service.get_tier_for_price(webhook_event.price_id)
    if webhook_event.subscription_id:
        user.stripe_subscription_id = webhook_event.subscription_id
    session.add(user)


def _handle_subscription_deleted(session: Session, webhook_event: Any) -> None:
    """Subscription ended — downgrade to FREE."""
    if not webhook_event.customer_id:
        return
    user = session.exec(
        select(User).where(User.stripe_customer_id == webhook_event.customer_id)
    ).first()
    if not user:
        return
    user.subscription_tier = SubscriptionTier.FREE
    user.stripe_subscription_id = None
    session.add(user)


def _handle_legacy_subscription_event(
    session: Session,
    payment_service: PaymentService,
    event: dict[str, Any],
    webhook_event: Any,
    stripe_event_id: str,
) -> bool:
    """Dispatch legacy subscription webhook event types.

    Returns False if the event should short-circuit without recording it.
    """
    if webhook_event.event_type == WebhookEventType.CHECKOUT_COMPLETED.value:
        return _handle_legacy_checkout_completed(
            session, payment_service, event, webhook_event, stripe_event_id
        )
    if webhook_event.event_type == WebhookEventType.SUBSCRIPTION_UPDATED.value:
        _handle_subscription_updated(session, payment_service, webhook_event)
    elif webhook_event.event_type == WebhookEventType.SUBSCRIPTION_DELETED.value:
        _handle_subscription_deleted(session, webhook_event)
    return True


def _process_webhook_event(
    session: Session,
    payment_service: PaymentService,
    payload: bytes,
    stripe_signature: str,
) -> WebhookResponse:
    """Verify, deduplicate, and persist a Stripe webhook event (runs in threadpool)."""
    try:
        event = payment_service.verify_webhook_signature(payload, stripe_signature)
    except WebhookVerificationError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )

    # Idempotency: Stripe retries webhooks that do not receive a timely 2xx.
    # We deduplicate on the Stripe event ID so that a retried delivery never
    # applies the same state transition twice.
    stripe_event_id = str(event["id"])
    existing = session.exec(
        select(ProcessedWebhookEvent).where(
            ProcessedWebhookEvent.stripe_event_id == stripe_event_id
        )
    ).first()
    if existing:
        logger.info("duplicate stripe event %s — skipping", stripe_event_id)
        return WebhookResponse(received=True)

    # Parse the event
    webhook_event = payment_service.parse_webhook_event(event)

    # Handle different event types.
    # Note: session.commit() is intentionally deferred to the single atomic
    # commit below, which records both the state change and the event ID together.
    try:
        handled, new_purchase, payment_failed_user = _handle_pass_event(
            session, payment_service, event, webhook_event
        )
    except _RetryLater as e:
        # Out-of-order delivery: do not record, answer 5xx so Stripe retries.
        session.rollback()
        logger.info("stripe event %s retried later: %s", stripe_event_id, e)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Event refers to state not recorded yet; please retry",
        )
    except PaymentError:
        # Do not record the event: a 5xx makes Stripe retry later.
        session.rollback()
        logger.exception("stripe lookup failed for event %s", stripe_event_id)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Payment provider unavailable; please retry",
        )

    if not handled and not _handle_legacy_subscription_event(
        session, payment_service, event, webhook_event, stripe_event_id
    ):
        return WebhookResponse(received=True)

    # Atomically record the processed event alongside any state changes.
    # If a concurrent delivery commits first the unique constraint raises
    # IntegrityError — we catch it and return 200 so Stripe stops retrying.
    session.add(
        ProcessedWebhookEvent(
            stripe_event_id=stripe_event_id,
            event_type=webhook_event.event_type,
        )
    )
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        logger.info(
            "concurrent duplicate stripe event %s — already processed",
            stripe_event_id,
        )
        return WebhookResponse(received=True)

    if new_purchase is not None and new_purchase.user_id is not None:
        # §312f(3) BGB order confirmation, sent once by a worker.
        _enqueue_pass_confirmation(new_purchase.id)
    if payment_failed_user is not None:
        _enqueue_payment_failed(payment_failed_user)

    return WebhookResponse(received=True)


def _enqueue_pass_confirmation(purchase_id: _uuid.UUID) -> None:
    """Queue the confirmation email; a broker outage must not fail the webhook."""
    from app.tasks.email_tasks import send_pass_confirmation_task

    try:
        send_pass_confirmation_task.delay(str(purchase_id))
    except Exception:
        logger.exception(
            "could not queue pass confirmation for purchase %s", purchase_id
        )


def _enqueue_payment_failed(user_id: _uuid.UUID) -> None:
    """Queue the "your payment failed" email; never fail the webhook."""
    from app.tasks.email_tasks import send_pass_payment_failed_task

    try:
        send_pass_payment_failed_task.delay(str(user_id))
    except Exception:
        logger.exception("could not queue payment-failed email for %s", user_id)


@router.post("/cancel", response_model=SubscriptionResponse)
async def cancel_subscription(
    current_user: CurrentUser,
) -> SubscriptionResponse:
    """
    Cancel the current subscription.

    Calls Stripe to schedule cancellation at end of billing period.
    The user retains access until the period ends; the DB tier is
    only downgraded when the customer.subscription.deleted webhook fires.
    """
    payment_service = get_payment_service()
    if payment_service is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Payment service is not configured",
        )

    if current_user.subscription_tier == SubscriptionTier.FREE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active subscription to cancel",
        )

    if not current_user.stripe_subscription_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No Stripe subscription found — contact support",
        )

    try:
        await payment_service.cancel_subscription(
            current_user.stripe_subscription_id, at_period_end=True
        )
        logger.info(
            "cancellation scheduled at period end for sub_id=%s",
            current_user.stripe_subscription_id,
        )
    except SubscriptionError as e:
        logger.warning(
            "cancel_subscription failed for sub_id=%s: %s",
            current_user.stripe_subscription_id,
            e,
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to cancel subscription. Please try again or contact support.",
        )

    return SubscriptionResponse(
        tier=pass_service.effective_tier(current_user),
        stripe_customer_id=current_user.stripe_customer_id,
        status="cancellation_scheduled",
        has_legacy_subscription=True,
    )
