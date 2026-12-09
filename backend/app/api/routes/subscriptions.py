"""Billing API endpoints.

HeimPath sells a one-time Buyer Pass (#312): POST /subscriptions/pass/checkout.
New subscriptions are no longer sold; existing PREMIUM/ENTERPRISE subscribers
are grandfathered and can still manage or cancel them via the portal.
Stripe webhooks grant, extend and refund passes and keep legacy
subscriptions in sync.
"""

import logging
import re
import uuid as _uuid
from datetime import datetime

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from pydantic import BaseModel, Field, HttpUrl, field_validator
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from app.api.deps import CurrentUser, get_db
from app.core.config import settings
from app.models import ProcessedWebhookEvent, SubscriptionTier, User
from app.services.buyer_pass_service import extend_pass, revoke_pass_period
from app.services.entitlements import buyer_pass_active, has_paid_access
from app.services.payment_service import (
    CheckoutSessionError,
    CustomerNotFoundError,
    SubscriptionError,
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


_RETURN_PATH = re.compile(r"^/(?!/)[A-Za-z0-9/_\-]*$")


class PassCheckoutRequest(BaseModel):
    """Start a Buyer Pass checkout; ``return_path`` is where to land after paying."""

    return_path: str = Field(default="/evaluate", max_length=200)

    @field_validator("return_path")
    @classmethod
    def _relative_path_only(cls, value: str) -> str:
        if not _RETURN_PATH.match(value):
            raise ValueError("return_path must be a relative app path like /evaluate")
        return value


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
    """Current subscription status."""

    tier: SubscriptionTier
    stripe_customer_id: str | None = None
    status: str | None = None
    has_paid_access: bool = False
    buyer_pass_active: bool = False
    buyer_pass_expires_at: datetime | None = None
    # True only for grandfathered subscribers (portal / cancel apply)
    has_subscription: bool = False


class WebhookResponse(BaseModel):
    """Webhook processing response."""

    received: bool


# Endpoints


@router.get("/current", response_model=SubscriptionResponse)
def get_current_subscription(
    current_user: CurrentUser,
) -> SubscriptionResponse:
    """
    Get the current user's subscription status.

    Returns the subscription tier and status.
    """
    return SubscriptionResponse(
        tier=current_user.subscription_tier,
        stripe_customer_id=current_user.stripe_customer_id,
        status="active"
        if current_user.subscription_tier != SubscriptionTier.FREE
        else None,
        has_paid_access=has_paid_access(current_user),
        buyer_pass_active=buyer_pass_active(current_user.buyer_pass_expires_at),
        buyer_pass_expires_at=current_user.buyer_pass_expires_at,
        has_subscription=bool(current_user.stripe_subscription_id),
    )


@router.post("/pass/checkout", response_model=CheckoutResponse)
async def create_pass_checkout_session(
    request: PassCheckoutRequest,
    current_user: CurrentUser,
) -> CheckoutResponse:
    """
    Start a Stripe checkout for the one-time Buyer Pass (EUR 89, 12 months).

    Buying while a pass is active extends it from the current end date.
    Redirect URLs are built server-side from FRONTEND_HOST.
    """
    payment_service = get_payment_service()
    if payment_service is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Payment service is not configured",
        )
    base = settings.FRONTEND_HOST.rstrip("/")
    try:
        result = await payment_service.create_pass_checkout_session(
            user_id=current_user.id,
            email=current_user.email,
            success_url=f"{base}{request.return_path}?pass=success",
            cancel_url=f"{base}/pricing?pass=cancelled",
            stripe_customer_id=current_user.stripe_customer_id,
        )
    except CheckoutSessionError as e:
        logger.exception("Buyer Pass checkout failed for user %s", current_user.id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not start checkout. Please try again.",
        ) from e
    return CheckoutResponse(session_id=result.session_id, url=result.url)


@router.post("/checkout", response_model=CheckoutResponse)
async def create_checkout_session(
    request: CreateCheckoutRequest,  # noqa: ARG001 — kept for API compatibility
    current_user: CurrentUser,  # noqa: ARG001
) -> CheckoutResponse:
    """
    Retired: new subscriptions are no longer sold (#312).

    Returns 410 Gone; use POST /subscriptions/pass/checkout instead.
    Existing subscribers are unaffected (portal and cancel still work).
    """
    raise HTTPException(
        status_code=status.HTTP_410_GONE,
        detail="Subscriptions are no longer sold. Buy the Buyer Pass instead.",
    )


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
    - checkout.session.completed: Activate subscription after payment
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
    if webhook_event.event_type == WebhookEventType.CHECKOUT_COMPLETED.value:
        # Subscription purchased — derive tier from price_id, not metadata,
        # to prevent tier elevation via attacker-controlled metadata values.
        user_id = webhook_event.metadata.get("user_id")
        session_id = event["data"]["object"]["id"]

        if user_id:
            try:
                user_uuid = _uuid.UUID(user_id)
            except ValueError:
                logger.warning(
                    "checkout.session.completed: invalid user_id %s in session %s",
                    user_id,
                    session_id,
                )
                return WebhookResponse(received=True)

            price_id = payment_service.get_checkout_price_id(session_id)
            if price_id is None:
                logger.warning(
                    "checkout.session.completed: no line items for session %s",
                    session_id,
                )
                return WebhookResponse(received=True)

            user = session.exec(select(User).where(User.id == user_uuid)).first()
            if payment_service.is_pass_price(price_id):
                # One-time Buyer Pass: extend access, never change the tier
                if user:
                    new_expiry = extend_pass(user)
                    if webhook_event.customer_id and not user.stripe_customer_id:
                        user.stripe_customer_id = webhook_event.customer_id
                    session.add(user)
                    logger.info(
                        "Buyer Pass granted to user %s until %s",
                        user.id,
                        new_expiry.isoformat(),
                    )
            else:
                # Legacy subscription checkout (no longer sold, kept for safety)
                tier = payment_service.get_tier_for_price(price_id)
                if tier == SubscriptionTier.FREE:
                    logger.warning(
                        "checkout.session.completed: unknown price_id %s for session %s",
                        price_id,
                        session_id,
                    )
                    return WebhookResponse(received=True)
                if user:
                    user.subscription_tier = tier
                    user.stripe_customer_id = webhook_event.customer_id
                    user.stripe_subscription_id = webhook_event.subscription_id
                    session.add(user)

    elif webhook_event.event_type == WebhookEventType.CHARGE_REFUNDED.value:
        # Full refund of a Buyer Pass payment: remove one pass period.
        # Only charges whose PaymentIntent carries our user_id (pass checkouts)
        # count, so refunds of legacy subscription invoices are ignored.
        charge = event["data"]["object"]
        refund_user_id = (charge.get("metadata") or {}).get("user_id")
        payment_intent_id = charge.get("payment_intent")
        if not refund_user_id and payment_intent_id:
            refund_user_id = payment_service.get_payment_intent_user_id(
                str(payment_intent_id)
            )
        if webhook_event.fully_refunded and refund_user_id:
            try:
                refund_uuid = _uuid.UUID(str(refund_user_id))
            except ValueError:
                refund_uuid = None
            user = (
                session.exec(select(User).where(User.id == refund_uuid)).first()
                if refund_uuid
                else None
            )
            if user:
                revoke_pass_period(user)
                session.add(user)
                logger.info("Buyer Pass refund processed for user %s", user.id)

    elif webhook_event.event_type == WebhookEventType.SUBSCRIPTION_UPDATED.value:
        # Subscription plan changed — update tier and subscription ID from the new price_id.
        if webhook_event.customer_id and webhook_event.price_id:
            statement = select(User).where(
                User.stripe_customer_id == webhook_event.customer_id
            )
            user = session.exec(statement).first()
            if user:
                new_tier = payment_service.get_tier_for_price(webhook_event.price_id)
                user.subscription_tier = new_tier
                if webhook_event.subscription_id:
                    user.stripe_subscription_id = webhook_event.subscription_id
                session.add(user)

    elif webhook_event.event_type == WebhookEventType.SUBSCRIPTION_DELETED.value:
        # Subscription ended — downgrade to FREE.
        if webhook_event.customer_id:
            statement = select(User).where(
                User.stripe_customer_id == webhook_event.customer_id
            )
            user = session.exec(statement).first()
            if user:
                user.subscription_tier = SubscriptionTier.FREE
                user.stripe_subscription_id = None
                session.add(user)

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
        tier=current_user.subscription_tier,
        stripe_customer_id=current_user.stripe_customer_id,
        status="cancellation_scheduled",
    )
