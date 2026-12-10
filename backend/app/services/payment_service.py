"""Stripe Payment Service.

Provides subscription management via Stripe including checkout sessions,
customer portal, and webhook processing.
"""

import hashlib
import logging
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from enum import Enum
from typing import Any

import pybreaker
import stripe
from stripe import InvalidRequestError, SignatureVerificationError

from app.core.circuit_breakers import stripe_breaker
from app.core.config import settings
from app.core.reliability import stripe_retry
from app.models import SubscriptionTier

logger = logging.getLogger(__name__)


class PaymentError(Exception):
    """Base exception for payment-related errors."""

    pass


class WebhookVerificationError(PaymentError):
    """Raised when webhook signature verification fails."""

    pass


class CustomerNotFoundError(PaymentError):
    """Raised when a Stripe customer is not found."""

    pass


class CheckoutSessionError(PaymentError):
    """Raised when checkout session creation fails."""

    pass


class StripeTaxNotActiveError(CheckoutSessionError):
    """STRIPE_AUTOMATIC_TAX is on but Stripe Tax is not activated."""


class SubscriptionError(PaymentError):
    """Raised when subscription operations fail."""

    pass


class WebhookEventType(str, Enum):
    """Stripe webhook event types we handle."""

    CHECKOUT_COMPLETED = "checkout.session.completed"
    SUBSCRIPTION_UPDATED = "customer.subscription.updated"
    SUBSCRIPTION_DELETED = "customer.subscription.deleted"
    INVOICE_PAID = "invoice.paid"
    INVOICE_PAYMENT_FAILED = "invoice.payment_failed"
    # One-time passes (#312)
    CHECKOUT_ASYNC_PAYMENT_SUCCEEDED = "checkout.session.async_payment_succeeded"
    CHARGE_REFUNDED = "charge.refunded"
    CHARGE_DISPUTE_CREATED = "charge.dispute.created"
    CHARGE_DISPUTE_CLOSED = "charge.dispute.closed"
    CHARGE_DISPUTE_UPDATED = "charge.dispute.updated"
    CHECKOUT_ASYNC_PAYMENT_FAILED = "checkout.session.async_payment_failed"


@dataclass
class CheckoutSessionResult:
    """Result of creating a checkout session."""

    session_id: str
    url: str
    customer_id: str | None = None


@dataclass
class PortalSessionResult:
    """Result of creating a customer portal session."""

    url: str


@dataclass
class SubscriptionInfo:
    """Information about a user's subscription."""

    tier: SubscriptionTier
    stripe_customer_id: str | None
    stripe_subscription_id: str | None
    status: str | None
    current_period_end: int | None


@dataclass
class WebhookEvent:
    """Processed webhook event data."""

    event_type: str
    customer_id: str | None
    subscription_id: str | None
    price_id: str | None
    status: str | None
    metadata: dict[str, Any]
    # Checkout-session details (one-time passes)
    mode: str | None = None
    payment_status: str | None = None
    payment_intent_id: str | None = None
    amount_total: int | None = None
    currency: str | None = None
    # charge.refunded: True only when the whole charge was refunded
    fully_refunded: bool = False
    # charge.dispute.closed: "won", "lost", ...
    dispute_status: str | None = None
    # charge.refunded: set for invoice (subscription) charges, never passes
    invoice_id: str | None = None
    # checkout.session.*: when the session (the order) was created
    created_at: datetime | None = None


def _term_message(duration_months: int | None) -> str:
    """What the buyer gets, shown above Stripe's pay button."""
    term = (
        "lifetime access"
        if duration_months is None
        else f"{duration_months} months of access"
    )
    return f"HeimPath Pass: {term}, one payment, no automatic renewal."


def _is_tax_setup_error(error: Exception) -> bool:
    """True if Stripe refused automatic tax because Stripe Tax is not set up."""
    text = str(getattr(error, "user_message", None) or error).lower()
    return "automatic_tax" in text or "stripe tax" in text or "tax settings" in text


class PaymentService:
    """Stripe Payment Service.

    Handles subscription management via Stripe including:
    - Creating checkout sessions for subscription upgrades
    - Creating customer portal sessions for subscription management
    - Processing webhooks for subscription lifecycle events
    - Mapping Stripe price IDs to subscription tiers

    Attributes:
        TIER_PRICE_MAP: Mapping of subscription tiers to Stripe price IDs.
    """

    def __init__(
        self,
        secret_key: str,
        webhook_secret: str | None = None,
        premium_price_id: str | None = None,
        enterprise_price_id: str | None = None,
    ) -> None:
        """Initialize the payment service.

        Args:
            secret_key: Stripe secret API key.
            webhook_secret: Stripe webhook signing secret.
            premium_price_id: Stripe price ID for premium tier.
            enterprise_price_id: Stripe price ID for enterprise tier.
        """
        self._secret_key = secret_key
        self._webhook_secret = webhook_secret
        self._premium_price_id = premium_price_id
        self._enterprise_price_id = enterprise_price_id

        # Configure Stripe
        stripe.api_key = secret_key

        # Build price to tier mapping
        self._price_to_tier: dict[str, SubscriptionTier] = {}
        if premium_price_id:
            self._price_to_tier[premium_price_id] = SubscriptionTier.PREMIUM
        if enterprise_price_id:
            self._price_to_tier[enterprise_price_id] = SubscriptionTier.ENTERPRISE

    def _get_tier_price_id(self, tier: SubscriptionTier) -> str | None:
        """Get the Stripe price ID for a subscription tier."""
        if tier == SubscriptionTier.PREMIUM:
            return self._premium_price_id
        elif tier == SubscriptionTier.ENTERPRISE:
            return self._enterprise_price_id
        return None

    def get_tier_for_price(self, price_id: str) -> SubscriptionTier:
        """Get the subscription tier for a Stripe price ID.

        Args:
            price_id: Stripe price ID.

        Returns:
            Corresponding subscription tier, defaults to FREE if unknown.
        """
        return self._price_to_tier.get(price_id, SubscriptionTier.FREE)

    def get_price(self, price_id: str) -> dict[str, Any]:
        """unit_amount, currency and tax_behavior of a Stripe price.

        Raises:
            PaymentError: If Stripe cannot be reached or answers with an error.
        """
        try:
            price = stripe_breaker.call(stripe.Price.retrieve, price_id)
        except pybreaker.CircuitBreakerError as e:
            raise PaymentError("Stripe circuit breaker is open") from e
        except stripe.StripeError as e:
            raise PaymentError(f"Could not read price {price_id}: {e}") from e
        return {
            "unit_amount": price.get("unit_amount"),
            "currency": price.get("currency"),
            "tax_behavior": price.get("tax_behavior"),
            "type": price.get("type"),
        }

    def get_payment_intent_metadata(self, payment_intent_id: str) -> dict[str, Any]:
        """Metadata of a PaymentIntent (pass checkouts set ``pass_code``).

        Raises:
            PaymentError: If Stripe cannot be reached or answers with an error.
        """
        try:
            intent = stripe_breaker.call(
                stripe.PaymentIntent.retrieve, payment_intent_id
            )
        except pybreaker.CircuitBreakerError as e:
            raise PaymentError("Stripe circuit breaker is open") from e
        except stripe.StripeError as e:
            raise PaymentError(
                f"Could not read payment intent {payment_intent_id}: {e}"
            ) from e
        return dict(intent.get("metadata") or {})

    def get_dispute_status(self, dispute_id: str) -> str:
        """The dispute's current status (webhooks can arrive out of order).

        Raises:
            PaymentError: If Stripe cannot be reached or answers with an error.
        """
        try:
            dispute = stripe_breaker.call(stripe.Dispute.retrieve, dispute_id)
        except pybreaker.CircuitBreakerError as e:
            raise PaymentError("Stripe circuit breaker is open") from e
        except stripe.StripeError as e:
            raise PaymentError(f"Could not read dispute {dispute_id}: {e}") from e
        return str(dispute.get("status") or "")

    def get_checkout_price_id(self, session_id: str) -> str | None:
        """Get the price ID from a completed checkout session's line items.

        Used to derive the subscription tier from the verified Stripe price
        rather than from attacker-controllable metadata.

        Args:
            session_id: Stripe checkout session ID.

        Returns:
            Price ID of the first line item, or None if the session has none.

        Raises:
            PaymentError: If Stripe cannot be reached or answers with an error.
                Callers must not acknowledge the webhook then, so Stripe
                retries instead of a paid purchase being dropped.
        """
        try:
            line_items = stripe_breaker.call(
                stripe.checkout.Session.list_line_items, session_id, limit=1
            )
        except pybreaker.CircuitBreakerError as e:
            raise PaymentError("Stripe circuit breaker is open") from e
        except stripe.StripeError as e:
            raise PaymentError(
                f"Could not read line items for session {session_id}: {e}"
            ) from e
        if line_items.data:
            return line_items.data[0].price.id
        return None

    async def create_customer(
        self,
        user_id: uuid.UUID,
        email: str,
        name: str | None = None,
    ) -> str:
        """Create a Stripe customer for a user.

        Args:
            user_id: User's UUID.
            email: User's email address.
            name: User's full name (optional).

        Returns:
            Stripe customer ID.

        Raises:
            PaymentError: If customer creation fails.
        """
        try:

            @stripe_retry
            def _do_create():
                return stripe.Customer.create(
                    email=email,
                    name=name,
                    metadata={"user_id": str(user_id)},
                )

            customer = stripe_breaker.call(_do_create)
            return customer.id
        except pybreaker.CircuitBreakerError as e:
            raise PaymentError("Stripe circuit breaker is open") from e
        except stripe.StripeError as e:
            raise PaymentError(f"Failed to create customer: {e}") from e

    async def get_or_create_customer(
        self,
        user_id: uuid.UUID,
        email: str,
        name: str | None = None,
        stripe_customer_id: str | None = None,
    ) -> str:
        """Get existing or create new Stripe customer.

        Args:
            user_id: User's UUID.
            email: User's email address.
            name: User's full name (optional).
            stripe_customer_id: Existing Stripe customer ID (optional).

        Returns:
            Stripe customer ID.
        """
        if stripe_customer_id:
            try:
                # Verify customer exists
                stripe_breaker.call(stripe.Customer.retrieve, stripe_customer_id)
                return stripe_customer_id
            except pybreaker.CircuitBreakerError as e:
                raise PaymentError("Stripe circuit breaker is open") from e
            except InvalidRequestError:
                # Customer doesn't exist, create new one
                pass

        return await self.create_customer(user_id, email, name)

    async def create_checkout_session(
        self,
        user_id: uuid.UUID,
        email: str,
        tier: SubscriptionTier,
        success_url: str,
        cancel_url: str,
        stripe_customer_id: str | None = None,
    ) -> CheckoutSessionResult:
        """Create a Stripe checkout session for subscription upgrade.

        Args:
            user_id: User's UUID.
            email: User's email address.
            tier: Target subscription tier.
            success_url: URL to redirect after successful payment.
            cancel_url: URL to redirect if user cancels.
            stripe_customer_id: Existing Stripe customer ID (optional).

        Returns:
            CheckoutSessionResult with session ID and checkout URL.

        Raises:
            CheckoutSessionError: If session creation fails.
        """
        price_id = self._get_tier_price_id(tier)
        if not price_id:
            raise CheckoutSessionError(f"No price configured for tier: {tier}")

        try:
            # Get or create customer
            customer_id = await self.get_or_create_customer(
                user_id=user_id,
                email=email,
                stripe_customer_id=stripe_customer_id,
            )

            idempotency_key = hashlib.sha256(
                f"checkout:{user_id}:{tier.value}".encode()
            ).hexdigest()[:40]

            @stripe_retry
            def _do_create():
                return stripe.checkout.Session.create(
                    customer=customer_id,
                    mode="subscription",
                    line_items=[{"price": price_id, "quantity": 1}],
                    success_url=success_url,
                    cancel_url=cancel_url,
                    # Only store user_id — tier is derived from price_id on receipt
                    # to prevent metadata tampering.
                    metadata={"user_id": str(user_id)},
                    idempotency_key=idempotency_key,
                )

            session = stripe_breaker.call(_do_create)

            return CheckoutSessionResult(
                session_id=session.id,
                url=session.url or "",
            )
        except pybreaker.CircuitBreakerError as e:
            raise CheckoutSessionError("Stripe circuit breaker is open") from e
        except stripe.StripeError as e:
            raise CheckoutSessionError(f"Failed to create checkout session: {e}") from e

    async def create_pass_checkout_session(
        self,
        user_id: uuid.UUID,
        email: str,
        price_id: str,
        pass_code: str,
        success_url: str,
        cancel_url: str,
        stripe_customer_id: str | None = None,
        immediate_start_consent_at: datetime | None = None,
        duration_months: int | None = None,
    ) -> CheckoutSessionResult:
        """Create a one-time payment checkout session for a pass (#312).

        ``immediate_start_consent_at`` (BGB §356(4) consent, given in the app
        before checkout) and ``duration_months`` (None = lifetime) travel in
        server-set metadata so the webhook stores what the buyer was shown.
        The consent statement is also printed on the Stripe invoice.

        The pass is derived from the verified line-item price on completion,
        never from metadata; ``pass_code`` in metadata is informational only.

        Raises:
            StripeTaxNotActiveError: automatic tax is on but Stripe Tax is off.
            CheckoutSessionError: If session creation fails.
        """
        from app.core.passes import IMMEDIATE_START_CONSENT_TEXT

        # Stripe Tax computes VAT from the billing address; pass prices are
        # tax-inclusive (tax_behavior="inclusive"), so buyers pay the shown price.
        tax_kwargs: dict[str, Any] = (
            {
                "automatic_tax": {"enabled": True},
                "customer_update": {"address": "auto", "name": "auto"},
            }
            if settings.STRIPE_AUTOMATIC_TAX
            else {}
        )
        metadata = {
            "user_id": str(user_id),
            "pass_code": pass_code,
            "duration_months": (
                "lifetime" if duration_months is None else str(duration_months)
            ),
        }
        invoice_data: dict[str, Any] = {}
        if immediate_start_consent_at is not None:
            consent_iso = immediate_start_consent_at.isoformat()
            metadata["immediate_start_consent_at"] = consent_iso
            # Backup record of the consent on a durable medium (§312f(3) BGB).
            invoice_data = {
                "footer": (
                    f'Consent given at {consent_iso}: "{IMMEDIATE_START_CONSENT_TEXT}"'
                ),
                "custom_fields": [
                    {"name": "Immediate start consent", "value": consent_iso[:30]}
                ],
            }
        try:
            customer_id = await self.get_or_create_customer(
                user_id=user_id,
                email=email,
                stripe_customer_id=stripe_customer_id,
            )

            @stripe_retry
            def _do_create():
                return stripe.checkout.Session.create(
                    customer=customer_id,
                    mode="payment",
                    line_items=[{"price": price_id, "quantity": 1}],
                    success_url=success_url,
                    cancel_url=cancel_url,
                    client_reference_id=str(user_id),
                    metadata=metadata,
                    payment_intent_data={"metadata": metadata},
                    # Billing address for EU VAT and the invoice.
                    billing_address_collection="required",
                    # The term next to the pay button, whatever the product
                    # is called in the Stripe dashboard.
                    custom_text={"submit": {"message": _term_message(duration_months)}},
                    invoice_creation={
                        "enabled": True,
                        **({"invoice_data": invoice_data} if invoice_data else {}),
                    },
                    **tax_kwargs,
                )

            session = stripe_breaker.call(_do_create)
            return CheckoutSessionResult(
                session_id=session.id, url=session.url or "", customer_id=customer_id
            )
        except pybreaker.CircuitBreakerError as e:
            raise CheckoutSessionError("Stripe circuit breaker is open") from e
        except stripe.StripeError as e:
            if settings.STRIPE_AUTOMATIC_TAX and _is_tax_setup_error(e):
                logger.error(
                    "Stripe Tax is not active for this account but "
                    "STRIPE_AUTOMATIC_TAX=true. Activate Stripe Tax in the Stripe "
                    "dashboard, or set STRIPE_AUTOMATIC_TAX=false (e.g. as a §19 "
                    "UStG Kleinunternehmer). Stripe said: %s",
                    e,
                )
                raise StripeTaxNotActiveError(str(e)) from e
            raise CheckoutSessionError(f"Failed to create checkout session: {e}") from e

    async def create_portal_session(
        self,
        stripe_customer_id: str,
        return_url: str,
    ) -> PortalSessionResult:
        """Create a Stripe customer portal session.

        Args:
            stripe_customer_id: Stripe customer ID.
            return_url: URL to return to after portal session.

        Returns:
            PortalSessionResult with portal URL.

        Raises:
            CustomerNotFoundError: If customer doesn't exist.
            PaymentError: If portal session creation fails.
        """
        try:

            @stripe_retry
            def _do_create():
                return stripe.billing_portal.Session.create(
                    customer=stripe_customer_id,
                    return_url=return_url,
                )

            session = stripe_breaker.call(_do_create)
            return PortalSessionResult(url=session.url)
        except pybreaker.CircuitBreakerError as e:
            raise PaymentError("Stripe circuit breaker is open") from e
        except InvalidRequestError as e:
            if "No such customer" in str(e):
                raise CustomerNotFoundError(
                    f"Customer not found: {stripe_customer_id}"
                ) from e
            raise PaymentError(f"Failed to create portal session: {e}") from e
        except stripe.StripeError as e:
            raise PaymentError(f"Failed to create portal session: {e}") from e

    async def cancel_subscription(
        self,
        subscription_id: str,
        at_period_end: bool = True,
    ) -> None:
        """Cancel a subscription.

        Args:
            subscription_id: Stripe subscription ID.
            at_period_end: If True, cancel at end of billing period.

        Raises:
            SubscriptionError: If cancellation fails.
        """
        try:
            if at_period_end:
                stripe.Subscription.modify(
                    subscription_id,
                    cancel_at_period_end=True,
                )
            else:
                stripe.Subscription.cancel(subscription_id)
        except stripe.StripeError as e:
            raise SubscriptionError(f"Failed to cancel subscription: {e}") from e

    async def get_subscription(
        self,
        subscription_id: str,
    ) -> SubscriptionInfo | None:
        """Get subscription information.

        Args:
            subscription_id: Stripe subscription ID.

        Returns:
            SubscriptionInfo or None if not found.
        """
        try:
            sub = stripe.Subscription.retrieve(subscription_id)
            price_id = (
                sub["items"]["data"][0]["price"]["id"] if sub["items"]["data"] else None
            )
            tier = (
                self.get_tier_for_price(price_id) if price_id else SubscriptionTier.FREE
            )

            return SubscriptionInfo(
                tier=tier,
                stripe_customer_id=sub.customer,
                stripe_subscription_id=sub.id,
                status=sub.status,
                current_period_end=sub.current_period_end,
            )
        except InvalidRequestError:
            return None
        except stripe.StripeError:
            return None

    def verify_webhook_signature(
        self,
        payload: bytes,
        signature: str,
    ) -> stripe.Event:
        """Verify and parse a Stripe webhook event.

        Args:
            payload: Raw webhook payload bytes.
            signature: Stripe-Signature header value.

        Returns:
            Parsed Stripe event.

        Raises:
            WebhookVerificationError: If signature verification fails.
        """
        if not self._webhook_secret:
            raise WebhookVerificationError("Webhook secret not configured")

        try:
            return stripe.Webhook.construct_event(
                payload,
                signature,
                self._webhook_secret,
            )
        except SignatureVerificationError as e:
            raise WebhookVerificationError(f"Invalid signature: {e}") from e
        except ValueError as e:
            raise WebhookVerificationError(f"Invalid payload: {e}") from e

    def parse_webhook_event(self, event: stripe.Event) -> WebhookEvent:
        """Parse a Stripe webhook event into our domain model.

        Args:
            event: Stripe event object.

        Returns:
            Parsed WebhookEvent with relevant data.
        """
        event_data = event.data.object
        metadata: dict[str, Any] = {}

        customer_id: str | None = None
        subscription_id: str | None = None
        price_id: str | None = None
        status: str | None = None

        mode: str | None = None
        payment_status: str | None = None
        payment_intent_id: str | None = None
        amount_total: int | None = None
        currency: str | None = None
        fully_refunded = False
        dispute_status: str | None = None
        invoice_id: str | None = None
        created_at: datetime | None = None

        if event.type in (
            WebhookEventType.CHECKOUT_COMPLETED.value,
            WebhookEventType.CHECKOUT_ASYNC_PAYMENT_SUCCEEDED.value,
            WebhookEventType.CHECKOUT_ASYNC_PAYMENT_FAILED.value,
        ):
            created = event_data.get("created")
            if created:
                created_at = datetime.fromtimestamp(int(created), tz=timezone.utc)
            customer_id = event_data.get("customer")
            subscription_id = event_data.get("subscription")
            metadata = event_data.get("metadata") or {}
            mode = event_data.get("mode")
            payment_status = event_data.get("payment_status")
            payment_intent_id = event_data.get("payment_intent")
            amount_total = event_data.get("amount_total")
            currency = event_data.get("currency")

        elif event.type == WebhookEventType.CHARGE_REFUNDED.value:
            customer_id = event_data.get("customer")
            payment_intent_id = event_data.get("payment_intent")
            invoice_id = event_data.get("invoice")
            amount = event_data.get("amount") or 0
            amount_refunded = event_data.get("amount_refunded") or 0
            fully_refunded = bool(event_data.get("refunded")) or (
                amount > 0 and amount_refunded >= amount
            )

        elif event.type in (
            WebhookEventType.CHARGE_DISPUTE_CREATED.value,
            WebhookEventType.CHARGE_DISPUTE_CLOSED.value,
            WebhookEventType.CHARGE_DISPUTE_UPDATED.value,
        ):
            payment_intent_id = event_data.get("payment_intent")
            dispute_status = event_data.get("status")

        elif event.type in (
            WebhookEventType.SUBSCRIPTION_UPDATED.value,
            WebhookEventType.SUBSCRIPTION_DELETED.value,
        ):
            customer_id = event_data.get("customer")
            subscription_id = event_data.get("id")
            status = event_data.get("status")
            items = event_data.get("items", {}).get("data", [])
            if items:
                price_id = items[0].get("price", {}).get("id")

        elif event.type in (
            WebhookEventType.INVOICE_PAID.value,
            WebhookEventType.INVOICE_PAYMENT_FAILED.value,
        ):
            customer_id = event_data.get("customer")
            subscription_id = event_data.get("subscription")

        return WebhookEvent(
            event_type=event.type,
            customer_id=customer_id,
            subscription_id=subscription_id,
            price_id=price_id,
            status=status,
            metadata=metadata,
            mode=mode,
            payment_status=payment_status,
            payment_intent_id=payment_intent_id,
            amount_total=amount_total,
            currency=currency,
            fully_refunded=fully_refunded,
            dispute_status=dispute_status,
            invoice_id=invoice_id,
            created_at=created_at,
        )


# Singleton instance
_payment_service: PaymentService | None = None


def get_payment_service() -> PaymentService | None:
    """Get the payment service singleton.

    Returns:
        PaymentService instance if Stripe is configured, None otherwise.
    """
    global _payment_service
    if _payment_service is None and settings.stripe_enabled:
        _payment_service = PaymentService(
            secret_key=settings.STRIPE_SECRET_KEY or "",
            webhook_secret=settings.STRIPE_WEBHOOK_SECRET,
            premium_price_id=settings.STRIPE_PREMIUM_PRICE_ID,
            enterprise_price_id=settings.STRIPE_ENTERPRISE_PRICE_ID,
        )
    return _payment_service
