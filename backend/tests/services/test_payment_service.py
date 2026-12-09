"""Tests for the Payment Service."""

import uuid
from datetime import datetime, timezone
from unittest.mock import MagicMock, patch

import pybreaker
import pytest
import stripe

from app.models import SubscriptionTier
from app.services.payment_service import (
    CheckoutSessionError,
    CheckoutSessionResult,
    CustomerNotFoundError,
    PaymentError,
    PaymentService,
    PortalSessionResult,
    SubscriptionInfo,
    WebhookEvent,
    WebhookEventType,
    WebhookVerificationError,
)


@pytest.fixture
def payment_service() -> PaymentService:
    """Create a payment service instance for testing."""
    return PaymentService(
        secret_key="sk_test_fake_key",
        webhook_secret="whsec_test_secret",
        premium_price_id="price_premium_123",
        enterprise_price_id="price_enterprise_456",
    )


class TestPaymentServiceInit:
    """Tests for PaymentService initialization."""

    def test_init_sets_stripe_api_key(self) -> None:
        """Test that initialization sets the Stripe API key."""
        _service = PaymentService(secret_key="sk_test_key")
        assert stripe.api_key == "sk_test_key"

    def test_init_builds_price_to_tier_mapping(self) -> None:
        """Test that price to tier mapping is built correctly."""
        service = PaymentService(
            secret_key="sk_test_key",
            premium_price_id="price_premium",
            enterprise_price_id="price_enterprise",
        )
        assert service.get_tier_for_price("price_premium") == SubscriptionTier.PREMIUM
        assert (
            service.get_tier_for_price("price_enterprise")
            == SubscriptionTier.ENTERPRISE
        )
        assert service.get_tier_for_price("unknown") == SubscriptionTier.FREE


class TestGetTierForPrice:
    """Tests for get_tier_for_price method."""

    def test_returns_premium_for_premium_price(
        self, payment_service: PaymentService
    ) -> None:
        """Test premium tier returned for premium price ID."""
        assert (
            payment_service.get_tier_for_price("price_premium_123")
            == SubscriptionTier.PREMIUM
        )

    def test_returns_enterprise_for_enterprise_price(
        self, payment_service: PaymentService
    ) -> None:
        """Test enterprise tier returned for enterprise price ID."""
        assert (
            payment_service.get_tier_for_price("price_enterprise_456")
            == SubscriptionTier.ENTERPRISE
        )

    def test_returns_free_for_unknown_price(
        self, payment_service: PaymentService
    ) -> None:
        """Test free tier returned for unknown price ID."""
        assert (
            payment_service.get_tier_for_price("unknown_price") == SubscriptionTier.FREE
        )


class TestCreateCustomer:
    """Tests for create_customer method."""

    @pytest.mark.asyncio
    async def test_creates_customer_successfully(
        self, payment_service: PaymentService
    ) -> None:
        """Test successful customer creation."""
        user_id = uuid.uuid4()
        mock_customer = MagicMock()
        mock_customer.id = "cus_test123"

        with patch.object(stripe.Customer, "create", return_value=mock_customer):
            result = await payment_service.create_customer(
                user_id=user_id,
                email="test@example.com",
                name="Test User",
            )
            assert result == "cus_test123"

    @pytest.mark.asyncio
    async def test_raises_payment_error_on_stripe_error(
        self, payment_service: PaymentService
    ) -> None:
        """Test PaymentError raised on Stripe API error."""
        with patch.object(
            stripe.Customer,
            "create",
            side_effect=stripe.StripeError("API error"),
        ):
            with pytest.raises(PaymentError) as exc_info:
                await payment_service.create_customer(
                    user_id=uuid.uuid4(),
                    email="test@example.com",
                )
            assert "Failed to create customer" in str(exc_info.value)


class TestCreateCheckoutSession:
    """Tests for create_checkout_session method."""

    @pytest.mark.asyncio
    async def test_creates_session_successfully(
        self, payment_service: PaymentService
    ) -> None:
        """Test successful checkout session creation."""
        user_id = uuid.uuid4()
        mock_customer = MagicMock()
        mock_customer.id = "cus_test123"
        mock_session = MagicMock()
        mock_session.id = "cs_test_session"
        mock_session.url = "https://checkout.stripe.com/test"

        with patch.object(stripe.Customer, "create", return_value=mock_customer):
            with patch.object(
                stripe.checkout.Session, "create", return_value=mock_session
            ):
                result = await payment_service.create_checkout_session(
                    user_id=user_id,
                    email="test@example.com",
                    tier=SubscriptionTier.PREMIUM,
                    success_url="https://example.com/success",
                    cancel_url="https://example.com/cancel",
                )

        assert isinstance(result, CheckoutSessionResult)
        assert result.session_id == "cs_test_session"
        assert result.url == "https://checkout.stripe.com/test"

    @pytest.mark.asyncio
    async def test_raises_error_for_unconfigured_tier(
        self, payment_service: PaymentService
    ) -> None:
        """Test error raised when tier has no price configured."""
        # Create service without price IDs
        service = PaymentService(secret_key="sk_test_key")

        with pytest.raises(CheckoutSessionError) as exc_info:
            await service.create_checkout_session(
                user_id=uuid.uuid4(),
                email="test@example.com",
                tier=SubscriptionTier.PREMIUM,
                success_url="https://example.com/success",
                cancel_url="https://example.com/cancel",
            )
        assert "No price configured" in str(exc_info.value)


class TestCreatePortalSession:
    """Tests for create_portal_session method."""

    @pytest.mark.asyncio
    async def test_creates_portal_session_successfully(
        self, payment_service: PaymentService
    ) -> None:
        """Test successful portal session creation."""
        mock_session = MagicMock()
        mock_session.url = "https://billing.stripe.com/portal/test"

        with patch.object(
            stripe.billing_portal.Session, "create", return_value=mock_session
        ):
            result = await payment_service.create_portal_session(
                stripe_customer_id="cus_test123",
                return_url="https://example.com/account",
            )

        assert isinstance(result, PortalSessionResult)
        assert result.url == "https://billing.stripe.com/portal/test"

    @pytest.mark.asyncio
    async def test_raises_customer_not_found_error(
        self, payment_service: PaymentService
    ) -> None:
        """Test CustomerNotFoundError raised for invalid customer."""
        with patch.object(
            stripe.billing_portal.Session,
            "create",
            side_effect=stripe.InvalidRequestError(
                message="No such customer", param=None
            ),
        ):
            with pytest.raises(CustomerNotFoundError):
                await payment_service.create_portal_session(
                    stripe_customer_id="cus_invalid",
                    return_url="https://example.com/account",
                )


class TestVerifyWebhookSignature:
    """Tests for verify_webhook_signature method."""

    def test_raises_error_when_secret_not_configured(self) -> None:
        """Test error raised when webhook secret is not set."""
        service = PaymentService(secret_key="sk_test_key", webhook_secret=None)

        with pytest.raises(WebhookVerificationError) as exc_info:
            service.verify_webhook_signature(b"payload", "signature")
        assert "not configured" in str(exc_info.value)

    def test_raises_error_on_invalid_signature(
        self, payment_service: PaymentService
    ) -> None:
        """Test error raised on invalid signature."""
        with patch.object(
            stripe.Webhook,
            "construct_event",
            side_effect=stripe.SignatureVerificationError(
                message="Invalid signature", sig_header=""
            ),
        ):
            with pytest.raises(WebhookVerificationError) as exc_info:
                payment_service.verify_webhook_signature(b"payload", "bad_sig")
            assert "Invalid signature" in str(exc_info.value)


class TestParseWebhookEvent:
    """Tests for parse_webhook_event method."""

    def test_parses_checkout_completed_event(
        self, payment_service: PaymentService
    ) -> None:
        """Test parsing checkout.session.completed event."""
        mock_event = MagicMock()
        mock_event.type = WebhookEventType.CHECKOUT_COMPLETED.value
        mock_event.data.object = {
            "customer": "cus_123",
            "subscription": "sub_456",
            "metadata": {"user_id": "user-uuid", "tier": "premium"},
        }

        result = payment_service.parse_webhook_event(mock_event)

        assert isinstance(result, WebhookEvent)
        assert result.event_type == WebhookEventType.CHECKOUT_COMPLETED.value
        assert result.customer_id == "cus_123"
        assert result.subscription_id == "sub_456"
        assert result.metadata["user_id"] == "user-uuid"

    def test_parses_subscription_updated_event(
        self, payment_service: PaymentService
    ) -> None:
        """Test parsing customer.subscription.updated event."""
        mock_event = MagicMock()
        mock_event.type = WebhookEventType.SUBSCRIPTION_UPDATED.value
        mock_event.data.object = {
            "id": "sub_456",
            "customer": "cus_123",
            "status": "active",
            "items": {"data": [{"price": {"id": "price_premium_123"}}]},
        }

        result = payment_service.parse_webhook_event(mock_event)

        assert result.event_type == WebhookEventType.SUBSCRIPTION_UPDATED.value
        assert result.subscription_id == "sub_456"
        assert result.status == "active"
        assert result.price_id == "price_premium_123"

    def test_parses_subscription_deleted_event(
        self, payment_service: PaymentService
    ) -> None:
        """Test parsing customer.subscription.deleted event."""
        mock_event = MagicMock()
        mock_event.type = WebhookEventType.SUBSCRIPTION_DELETED.value
        mock_event.data.object = {
            "id": "sub_456",
            "customer": "cus_123",
            "status": "canceled",
            "items": {"data": []},
        }

        result = payment_service.parse_webhook_event(mock_event)

        assert result.event_type == WebhookEventType.SUBSCRIPTION_DELETED.value
        assert result.status == "canceled"


class TestGetSubscription:
    """Tests for get_subscription method."""

    @pytest.mark.asyncio
    async def test_returns_subscription_info(
        self, payment_service: PaymentService
    ) -> None:
        """Test successful subscription retrieval."""
        # Create a mock that acts like a Stripe object (supports both dict and attribute access)
        mock_sub = MagicMock()
        mock_sub.__getitem__ = lambda self, key: {
            "id": "sub_123",
            "customer": "cus_456",
            "status": "active",
            "current_period_end": 1234567890,
            "items": {"data": [{"price": {"id": "price_premium_123"}}]},
        }[key]
        mock_sub.id = "sub_123"
        mock_sub.customer = "cus_456"
        mock_sub.status = "active"
        mock_sub.current_period_end = 1234567890

        with patch.object(stripe.Subscription, "retrieve", return_value=mock_sub):
            result = await payment_service.get_subscription("sub_123")

        assert isinstance(result, SubscriptionInfo)
        assert result.tier == SubscriptionTier.PREMIUM
        assert result.status == "active"

    @pytest.mark.asyncio
    async def test_returns_none_for_invalid_subscription(
        self, payment_service: PaymentService
    ) -> None:
        """Test None returned for non-existent subscription."""
        with patch.object(
            stripe.Subscription,
            "retrieve",
            side_effect=stripe.InvalidRequestError(
                message="No such subscription", param=None
            ),
        ):
            result = await payment_service.get_subscription("sub_invalid")
            assert result is None


class TestGetCheckoutPriceId:
    """Tests for get_checkout_price_id method."""

    def test_returns_price_id_from_line_items(
        self, payment_service: PaymentService
    ) -> None:
        """Test price ID returned from checkout session line items."""
        mock_price = MagicMock()
        mock_price.id = "price_premium_123"
        mock_item = MagicMock()
        mock_item.price = mock_price
        mock_line_items = MagicMock()
        mock_line_items.data = [mock_item]

        with patch.object(
            stripe.checkout.Session, "list_line_items", return_value=mock_line_items
        ):
            result = payment_service.get_checkout_price_id("cs_test_123")
        assert result == "price_premium_123"

    def test_returns_none_when_no_line_items(
        self, payment_service: PaymentService
    ) -> None:
        """Test None returned when session has no line items."""
        mock_line_items = MagicMock()
        mock_line_items.data = []

        with patch.object(
            stripe.checkout.Session, "list_line_items", return_value=mock_line_items
        ):
            result = payment_service.get_checkout_price_id("cs_empty")
        assert result is None

    def test_raises_on_stripe_error(self, payment_service: PaymentService) -> None:
        """#312: a lookup failure must raise so the webhook is retried, not dropped."""
        with patch.object(
            stripe.checkout.Session,
            "list_line_items",
            side_effect=stripe.StripeError("API error"),
        ):
            with pytest.raises(PaymentError):
                payment_service.get_checkout_price_id("cs_error")


def _event(event_type: str, obj: dict) -> stripe.Event:
    return stripe.Event.construct_from(
        {"id": "evt_1", "object": "event", "type": event_type, "data": {"object": obj}},
        "sk_test",
    )


class TestParsePassEvents:
    """parse_webhook_event with realistic Stripe payloads (one-time passes)."""

    def test_paid_one_time_checkout(self, payment_service: PaymentService) -> None:
        parsed = payment_service.parse_webhook_event(
            _event(
                "checkout.session.completed",
                {
                    "id": "cs_test_a1",
                    "object": "checkout.session",
                    "mode": "payment",
                    "payment_status": "paid",
                    "status": "complete",
                    "customer": "cus_123",
                    "subscription": None,
                    "payment_intent": "pi_123",
                    "amount_total": 8900,
                    "currency": "eur",
                    "client_reference_id": "6c1f0a7e-0000-4000-8000-000000000001",
                    "metadata": {
                        "user_id": "6c1f0a7e-0000-4000-8000-000000000001",
                        "pass_code": "buyer",
                    },
                },
            )
        )
        assert parsed.mode == "payment"
        assert parsed.payment_status == "paid"
        assert parsed.payment_intent_id == "pi_123"
        assert parsed.amount_total == 8900
        assert parsed.currency == "eur"
        assert parsed.customer_id == "cus_123"
        assert parsed.metadata["user_id"].endswith("0001")

    def test_round3_fields(self, payment_service: PaymentService) -> None:
        """Order time, invoice (legacy refunds), dispute.updated, async failure."""
        from datetime import datetime, timezone

        parsed = payment_service.parse_webhook_event(
            _event(
                "checkout.session.async_payment_failed",
                {"id": "cs_f", "mode": "payment", "created": 1764583200},
            )
        )
        assert parsed.event_type == "checkout.session.async_payment_failed"
        assert parsed.created_at == datetime(2025, 12, 1, 10, 0, tzinfo=timezone.utc)

        refund = payment_service.parse_webhook_event(
            _event(
                "charge.refunded",
                {"id": "ch_1", "payment_intent": "pi_1", "invoice": "in_1"},
            )
        )
        assert refund.invoice_id == "in_1"

        updated = payment_service.parse_webhook_event(
            _event(
                "charge.dispute.updated",
                {"id": "dp_1", "payment_intent": "pi_1", "status": "needs_response"},
            )
        )
        assert updated.dispute_status == "needs_response"

    def test_async_payment_succeeded(self, payment_service: PaymentService) -> None:
        parsed = payment_service.parse_webhook_event(
            _event(
                "checkout.session.async_payment_succeeded",
                {
                    "id": "cs_sepa",
                    "mode": "payment",
                    "payment_status": "paid",
                    "payment_intent": "pi_sepa",
                    "metadata": {"user_id": "u"},
                },
            )
        )
        assert parsed.payment_status == "paid"
        assert parsed.payment_intent_id == "pi_sepa"

    def test_full_and_partial_refund(self, payment_service: PaymentService) -> None:
        full = payment_service.parse_webhook_event(
            _event(
                "charge.refunded",
                {
                    "id": "ch_1",
                    "object": "charge",
                    "amount": 8900,
                    "amount_refunded": 8900,
                    "refunded": True,
                    "payment_intent": "pi_1",
                    "customer": "cus_1",
                },
            )
        )
        partial = payment_service.parse_webhook_event(
            _event(
                "charge.refunded",
                {
                    "id": "ch_2",
                    "amount": 8900,
                    "amount_refunded": 1000,
                    "refunded": False,
                    "payment_intent": "pi_2",
                },
            )
        )
        assert full.fully_refunded and full.payment_intent_id == "pi_1"
        assert not partial.fully_refunded

    def test_dispute_events(self, payment_service: PaymentService) -> None:
        created = payment_service.parse_webhook_event(
            _event(
                "charge.dispute.created",
                {
                    "id": "dp_1",
                    "object": "dispute",
                    "charge": "ch_1",
                    "payment_intent": "pi_1",
                    "status": "needs_response",
                    "reason": "fraudulent",
                },
            )
        )
        closed = payment_service.parse_webhook_event(
            _event(
                "charge.dispute.closed",
                {"id": "dp_1", "payment_intent": "pi_1", "status": "lost"},
            )
        )
        assert created.payment_intent_id == "pi_1"
        assert closed.dispute_status == "lost"


class TestCreatePassCheckout:
    """One-time pass checkout session parameters."""

    @pytest.mark.asyncio
    async def test_payment_mode_with_automatic_tax(
        self, payment_service: PaymentService, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        from app.core.config import settings

        monkeypatch.setattr(settings, "STRIPE_AUTOMATIC_TAX", True)
        session = MagicMock(id="cs_1", url="https://stripe/x")
        with (
            patch.object(payment_service, "get_or_create_customer", return_value="cus"),
            patch.object(
                stripe.checkout.Session, "create", return_value=session
            ) as create,
        ):
            result = await payment_service.create_pass_checkout_session(
                user_id=uuid.uuid4(),
                email="a@example.com",
                price_id="price_pass",
                pass_code="buyer",
                success_url="https://app/s",
                cancel_url="https://app/c",
                immediate_start_consent_at=datetime(2026, 12, 1, tzinfo=timezone.utc),
            )
        kwargs = create.call_args.kwargs
        assert result.session_id == "cs_1"
        consent = "2026-12-01T00:00:00+00:00"
        assert kwargs["metadata"]["immediate_start_consent_at"] == consent
        assert kwargs["payment_intent_data"]["metadata"] == kwargs["metadata"]
        assert kwargs["mode"] == "payment"
        assert kwargs["automatic_tax"] == {"enabled": True}
        assert kwargs["customer_update"]["address"] == "auto"
        message = kwargs["custom_text"]["submit"]["message"]
        assert "no automatic renewal" in message

    @pytest.mark.asyncio
    async def test_automatic_tax_can_be_disabled(
        self, payment_service: PaymentService, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        from app.core.config import settings

        monkeypatch.setattr(settings, "STRIPE_AUTOMATIC_TAX", False)
        session = MagicMock(id="cs_1", url="https://stripe/x")
        with (
            patch.object(payment_service, "get_or_create_customer", return_value="cus"),
            patch.object(
                stripe.checkout.Session, "create", return_value=session
            ) as create,
        ):
            await payment_service.create_pass_checkout_session(
                user_id=uuid.uuid4(),
                email="a@example.com",
                price_id="price_pass",
                pass_code="buyer",
                success_url="https://app/s",
                cancel_url="https://app/c",
            )
        assert "automatic_tax" not in create.call_args.kwargs


class TestPassCheckoutExtras:
    """Consent on the invoice, duration metadata, Stripe Tax errors."""

    @pytest.mark.asyncio
    async def test_invoice_footer_and_duration_metadata(
        self, payment_service: PaymentService
    ) -> None:
        from app.core.passes import IMMEDIATE_START_CONSENT_TEXT

        session = MagicMock(id="cs_1", url="https://stripe/x")
        with (
            patch.object(
                payment_service, "get_or_create_customer", return_value="cus_9"
            ),
            patch.object(
                stripe.checkout.Session, "create", return_value=session
            ) as create,
        ):
            result = await payment_service.create_pass_checkout_session(
                user_id=uuid.uuid4(),
                email="a@example.com",
                price_id="price_pass",
                pass_code="buyer",
                success_url="https://app/s",
                cancel_url="https://app/c",
                immediate_start_consent_at=datetime(2026, 12, 1, tzinfo=timezone.utc),
                duration_months=None,
            )
        kwargs = create.call_args.kwargs
        assert result.customer_id == "cus_9"
        assert kwargs["metadata"]["duration_months"] == "lifetime"
        invoice = kwargs["invoice_creation"]
        assert invoice["enabled"] is True
        assert IMMEDIATE_START_CONSENT_TEXT in invoice["invoice_data"]["footer"]
        field = invoice["invoice_data"]["custom_fields"][0]
        assert len(field["value"]) <= 30

    @pytest.mark.asyncio
    async def test_inactive_stripe_tax_raises_a_clear_error(
        self,
        payment_service: PaymentService,
        monkeypatch: pytest.MonkeyPatch,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        from app.core.config import settings
        from app.services.payment_service import StripeTaxNotActiveError

        monkeypatch.setattr(settings, "STRIPE_AUTOMATIC_TAX", True)
        error = stripe.InvalidRequestError(
            "Stripe Tax has not been activated on your account.", param="automatic_tax"
        )
        with (
            patch.object(payment_service, "get_or_create_customer", return_value="cus"),
            patch.object(stripe.checkout.Session, "create", side_effect=error),
            pytest.raises(StripeTaxNotActiveError),
        ):
            await payment_service.create_pass_checkout_session(
                user_id=uuid.uuid4(),
                email="a@example.com",
                price_id="price_pass",
                pass_code="buyer",
                success_url="https://app/s",
                cancel_url="https://app/c",
            )
        assert "STRIPE_AUTOMATIC_TAX=false" in caplog.text


class TestReliability:
    """Tests for retry, idempotency, and circuit-breaker behaviour."""

    @pytest.mark.asyncio
    async def test_checkout_session_passes_idempotency_key(
        self, payment_service: PaymentService
    ) -> None:
        """stripe.checkout.Session.create receives an idempotency_key."""
        user_id = uuid.uuid4()
        mock_customer = MagicMock()
        mock_customer.id = "cus_test123"
        mock_session = MagicMock()
        mock_session.id = "cs_test_session"
        mock_session.url = "https://checkout.stripe.com/test"

        with patch.object(stripe.Customer, "create", return_value=mock_customer):
            with patch.object(
                stripe.checkout.Session, "create", return_value=mock_session
            ) as mock_create:
                await payment_service.create_checkout_session(
                    user_id=user_id,
                    email="test@example.com",
                    tier=SubscriptionTier.PREMIUM,
                    success_url="https://example.com/success",
                    cancel_url="https://example.com/cancel",
                )

        _, kwargs = mock_create.call_args
        assert "idempotency_key" in kwargs
        assert len(kwargs["idempotency_key"]) == 40  # sha256 hex truncated to 40 chars

    @pytest.mark.asyncio
    async def test_checkout_idempotency_key_is_deterministic(
        self, payment_service: PaymentService
    ) -> None:
        """Same user+tier always produces the same idempotency key."""
        user_id = uuid.uuid4()
        mock_customer = MagicMock()
        mock_customer.id = "cus_test123"
        mock_session = MagicMock()
        mock_session.id = "cs_test"
        mock_session.url = "https://checkout.stripe.com/test"

        captured_keys: list[str] = []

        def _capture_create(**kwargs):
            captured_keys.append(kwargs["idempotency_key"])
            return mock_session

        with patch.object(stripe.Customer, "create", return_value=mock_customer):
            with patch.object(
                stripe.checkout.Session, "create", side_effect=_capture_create
            ):
                for _ in range(2):
                    await payment_service.create_checkout_session(
                        user_id=user_id,
                        email="test@example.com",
                        tier=SubscriptionTier.PREMIUM,
                        success_url="https://example.com/success",
                        cancel_url="https://example.com/cancel",
                    )

        assert captured_keys[0] == captured_keys[1]

    @pytest.mark.asyncio
    async def test_circuit_breaker_open_raises_checkout_error(
        self, payment_service: PaymentService
    ) -> None:
        """CircuitBreakerError from stripe_breaker is converted to CheckoutSessionError."""
        mock_customer = MagicMock()
        mock_customer.id = "cus_existing"

        # Provide stripe_customer_id so get_or_create_customer calls retrieve
        # via stripe_breaker.call (first call → succeeds), then checkout.Session.create
        # via stripe_breaker.call (second call → raises CircuitBreakerError).
        with patch(
            "app.services.payment_service.stripe_breaker.call",
            side_effect=[mock_customer, pybreaker.CircuitBreakerError()],
        ):
            with pytest.raises(CheckoutSessionError) as exc_info:
                await payment_service.create_checkout_session(
                    user_id=uuid.uuid4(),
                    email="test@example.com",
                    tier=SubscriptionTier.PREMIUM,
                    success_url="https://example.com/success",
                    cancel_url="https://example.com/cancel",
                    stripe_customer_id="cus_existing",
                )

        assert "circuit breaker" in str(exc_info.value).lower()

    @pytest.mark.asyncio
    async def test_circuit_breaker_open_raises_payment_error_for_portal(
        self, payment_service: PaymentService
    ) -> None:
        """CircuitBreakerError during portal session creation raises PaymentError."""
        with patch(
            "app.services.payment_service.stripe_breaker.call",
            side_effect=pybreaker.CircuitBreakerError(),
        ):
            with pytest.raises(PaymentError) as exc_info:
                await payment_service.create_portal_session(
                    stripe_customer_id="cus_test123",
                    return_url="https://example.com/account",
                )

        assert "circuit breaker" in str(exc_info.value).lower()
