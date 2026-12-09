"""Tests for Subscription API endpoints."""

from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session
from sqlmodel import select as sql_select

from app import crud
from app.core.config import settings
from app.models import ProcessedWebhookEvent, SubscriptionTier, User, UserCreate
from app.services.entitlements import has_paid_access
from app.services.payment_service import (
    CheckoutSessionResult,
    CustomerNotFoundError,
    SubscriptionError,
    WebhookEvent,
    WebhookEventType,
    WebhookVerificationError,
)
from tests.utils.utils import random_email, random_lower_string

# ── Helpers ───────────────────────────────────────────────────────────────────


def _create_premium_user_with_stripe(
    db: Session,
    customer_id: str = "",
    subscription_id: str = "",
) -> tuple[User, str, str]:
    """Create a PREMIUM user with Stripe IDs; return (user, username, password)."""
    username = random_email()
    password = random_lower_string()
    user_in = UserCreate(email=username, password=password)
    user = crud.create_user(session=db, user_create=user_in)
    user.subscription_tier = SubscriptionTier.PREMIUM
    user.stripe_customer_id = customer_id or f"cus_{random_lower_string()[:8]}"
    user.stripe_subscription_id = subscription_id or f"sub_{random_lower_string()[:8]}"
    db.add(user)
    db.commit()
    db.refresh(user)
    return user, username, password


def _login_headers(client: TestClient, username: str, password: str) -> dict[str, str]:
    r = client.post(
        f"{settings.API_V1_STR}/login/access-token",
        data={"username": username, "password": password},
    )
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_get_current_subscription_free_user(
    client: TestClient, normal_user_token_headers: dict[str, str]
) -> None:
    """Test getting subscription status for free tier user."""
    r = client.get(
        f"{settings.API_V1_STR}/subscriptions/current",
        headers=normal_user_token_headers,
    )
    assert r.status_code == 200
    data = r.json()
    assert data["tier"] == "free"
    assert data["status"] is None


def test_get_current_subscription_unauthenticated(client: TestClient) -> None:
    """Test that unauthenticated users cannot get subscription status."""
    r = client.get(f"{settings.API_V1_STR}/subscriptions/current")
    assert r.status_code == 401


def test_create_portal_session_no_subscription(
    client: TestClient, normal_user_token_headers: dict[str, str]
) -> None:
    """Test portal session fails for user without subscription."""
    mock_service = MagicMock()
    mock_service.is_pass_price.return_value = False

    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=mock_service
    ):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/portal",
            headers=normal_user_token_headers,
            json={"return_url": "https://example.com/account"},
        )
        assert r.status_code == 400
        assert "No active subscription" in r.json()["detail"]


def test_cancel_subscription_no_active_subscription(
    client: TestClient, normal_user_token_headers: dict[str, str]
) -> None:
    """Test cancellation fails when user has no active subscription."""
    mock_service = MagicMock()
    mock_service.is_pass_price.return_value = False

    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=mock_service
    ):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/cancel",
            headers=normal_user_token_headers,
        )
        assert r.status_code == 400
        assert "No active subscription" in r.json()["detail"]


def test_cancel_subscription_success(client: TestClient, db: Session) -> None:
    """Cancel schedules via Stripe; DB tier stays until webhook fires."""
    user, username, password = _create_premium_user_with_stripe(db)
    headers = _login_headers(client, username, password)

    mock_service = MagicMock()
    mock_service.is_pass_price.return_value = False
    mock_service.cancel_subscription = AsyncMock(return_value=None)

    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=mock_service
    ):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/cancel",
            headers=headers,
        )
        assert r.status_code == 200
        data = r.json()
        # Tier stays PREMIUM until SUBSCRIPTION_DELETED webhook fires
        assert data["tier"] == "premium"
        assert data["status"] == "cancellation_scheduled"
        mock_service.cancel_subscription.assert_called_once_with(
            user.stripe_subscription_id, at_period_end=True
        )

    # DB tier must NOT be downgraded immediately
    db.refresh(user)
    assert user.subscription_tier == SubscriptionTier.PREMIUM


def test_cancel_subscription_no_stripe_subscription_id(
    client: TestClient, db: Session
) -> None:
    """Cancel returns 400 when stripe_subscription_id is missing."""
    username = random_email()
    password = random_lower_string()
    user_in = UserCreate(email=username, password=password)
    user = crud.create_user(session=db, user_create=user_in)
    user.subscription_tier = SubscriptionTier.PREMIUM
    # Deliberately no stripe_subscription_id
    db.add(user)
    db.commit()
    headers = _login_headers(client, username, password)

    mock_service = MagicMock()
    mock_service.is_pass_price.return_value = False

    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=mock_service
    ):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/cancel",
            headers=headers,
        )
        assert r.status_code == 400
        assert "No Stripe subscription found" in r.json()["detail"]


def test_webhook_stripe_not_configured(client: TestClient) -> None:
    """Test webhook returns error when Stripe is not configured."""
    with patch("app.api.routes.subscriptions.get_payment_service", return_value=None):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/webhook",
            content=b"{}",
            headers={"Stripe-Signature": "test_sig"},
        )
        assert r.status_code == 503


def test_webhook_invalid_signature(client: TestClient) -> None:
    """Test webhook returns error for invalid signature."""
    mock_service = MagicMock()
    mock_service.is_pass_price.return_value = False
    mock_service.verify_webhook_signature.side_effect = WebhookVerificationError(
        "Invalid signature"
    )

    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=mock_service
    ):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/webhook",
            content=b"{}",
            headers={"Stripe-Signature": "bad_sig"},
        )
        assert r.status_code == 400
        assert "Invalid signature" in r.json()["detail"]


def test_get_current_subscription_premium_user(client: TestClient, db: Session) -> None:
    """Test getting subscription status for premium tier user."""
    # Create a user with premium subscription
    username = random_email()
    password = random_lower_string()
    user_in = UserCreate(email=username, password=password)
    user = crud.create_user(session=db, user_create=user_in)
    user.subscription_tier = SubscriptionTier.PREMIUM
    db.add(user)
    db.commit()

    # Login
    login_data = {"username": username, "password": password}
    r = client.post(f"{settings.API_V1_STR}/login/access-token", data=login_data)
    tokens = r.json()
    headers = {"Authorization": f"Bearer {tokens['access_token']}"}

    r = client.get(
        f"{settings.API_V1_STR}/subscriptions/current",
        headers=headers,
    )
    assert r.status_code == 200
    data = r.json()
    assert data["tier"] == "premium"
    assert data["status"] == "active"


def _make_webhook_event(
    event_type: str,
    data_object: dict,
    metadata: dict,
    event_id: str | None = None,
) -> tuple[MagicMock, WebhookEvent]:
    """Build a MagicMock that quacks like a stripe.Event for webhook tests."""
    eid = event_id or f"evt_{random_lower_string()}"
    raw_event: MagicMock = MagicMock()
    raw_event.__getitem__ = MagicMock(
        side_effect=lambda k: {
            "id": eid,
            "data": {"object": data_object},
        }.get(k, MagicMock())
    )

    parsed = WebhookEvent(
        event_type=event_type,
        customer_id=data_object.get("customer"),
        subscription_id=data_object.get("subscription"),
        price_id=None,
        status=None,
        metadata=metadata,
    )
    return raw_event, parsed


def test_webhook_checkout_derives_tier_from_price_id(
    client: TestClient, db: Session
) -> None:
    """M1: checkout.session.completed uses price_id, not metadata, for tier."""
    username = random_email()
    password = random_lower_string()
    user_in = UserCreate(email=username, password=password)
    user = crud.create_user(session=db, user_create=user_in)
    db.commit()

    session_obj = {
        "id": "cs_test",
        "customer": "cus_111",
        "subscription": "sub_111",
    }
    raw_event, parsed_event = _make_webhook_event(
        WebhookEventType.CHECKOUT_COMPLETED.value,
        session_obj,
        {"user_id": str(user.id)},
    )

    mock_service = MagicMock()
    mock_service.is_pass_price.return_value = False
    mock_service.verify_webhook_signature.return_value = raw_event
    mock_service.parse_webhook_event.return_value = parsed_event
    # Price lookup returns the premium price — this is the trusted source
    mock_service.get_checkout_price_id.return_value = "price_premium"
    mock_service.get_tier_for_price.return_value = SubscriptionTier.PREMIUM

    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=mock_service
    ):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/webhook",
            content=b"{}",
            headers={"Stripe-Signature": "sig"},
        )
        assert r.status_code == 200
        assert r.json()["received"] is True

    db.refresh(user)
    assert user.subscription_tier == SubscriptionTier.PREMIUM
    assert user.stripe_customer_id == "cus_111"
    assert user.stripe_subscription_id == "sub_111"
    # Verify tier was derived from price_id, not metadata
    mock_service.get_checkout_price_id.assert_called_once_with("cs_test")
    mock_service.get_tier_for_price.assert_called_once_with("price_premium")


def test_webhook_checkout_unknown_price_logs_warning(
    client: TestClient, db: Session
) -> None:
    """M1: unknown price_id logs a warning and does not change user tier."""
    username = random_email()
    password = random_lower_string()
    user_in = UserCreate(email=username, password=password)
    user = crud.create_user(session=db, user_create=user_in)
    db.commit()

    session_obj = {"id": "cs_unknown", "customer": "cus_222", "subscription": "sub_222"}
    raw_event, parsed_event = _make_webhook_event(
        WebhookEventType.CHECKOUT_COMPLETED.value,
        session_obj,
        {"user_id": str(user.id)},
    )

    mock_service = MagicMock()
    mock_service.is_pass_price.return_value = False
    mock_service.verify_webhook_signature.return_value = raw_event
    mock_service.parse_webhook_event.return_value = parsed_event
    mock_service.get_checkout_price_id.return_value = "price_unknown"
    # Unknown price → FREE tier (default)
    mock_service.get_tier_for_price.return_value = SubscriptionTier.FREE

    with (
        patch("app.api.routes.subscriptions.logger") as mock_logger,
        patch(
            "app.api.routes.subscriptions.get_payment_service",
            return_value=mock_service,
        ),
    ):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/webhook",
            content=b"{}",
            headers={"Stripe-Signature": "sig"},
        )
        assert r.status_code == 200
        mock_logger.warning.assert_called()
        assert "unknown price_id" in mock_logger.warning.call_args[0][0]

    db.refresh(user)
    # Tier must NOT be changed when price resolves to FREE (unknown)
    assert user.subscription_tier == SubscriptionTier.FREE


# ── Webhook: M10 — subscription_deleted downgrades tier ─────────────────────


def test_webhook_subscription_deleted_downgrades_user(
    client: TestClient, db: Session
) -> None:
    """M10: customer.subscription.deleted sets tier=FREE via stripe_customer_id."""
    user, _username, _password = _create_premium_user_with_stripe(db)

    parsed_event = WebhookEvent(
        event_type=WebhookEventType.SUBSCRIPTION_DELETED.value,
        customer_id=user.stripe_customer_id,
        subscription_id=user.stripe_subscription_id,
        price_id=None,
        status="canceled",
        metadata={},
    )
    raw_event = MagicMock()
    raw_event.__getitem__ = MagicMock(
        side_effect=lambda k: {
            "id": f"evt_{random_lower_string()}",
            "data": {"object": {}},
        }.get(k, MagicMock())
    )

    mock_service = MagicMock()
    mock_service.is_pass_price.return_value = False
    mock_service.verify_webhook_signature.return_value = raw_event
    mock_service.parse_webhook_event.return_value = parsed_event

    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=mock_service
    ):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/webhook",
            content=b"{}",
            headers={"Stripe-Signature": "sig"},
        )
        assert r.status_code == 200

    db.refresh(user)
    assert user.subscription_tier == SubscriptionTier.FREE
    assert user.stripe_subscription_id is None


def test_webhook_subscription_updated_changes_tier(
    client: TestClient, db: Session
) -> None:
    """customer.subscription.updated updates tier and subscription_id via stripe_customer_id."""
    user, _username, _password = _create_premium_user_with_stripe(db)
    new_subscription_id = f"sub_{random_lower_string()[:8]}_enterprise"

    parsed_event = WebhookEvent(
        event_type=WebhookEventType.SUBSCRIPTION_UPDATED.value,
        customer_id=user.stripe_customer_id,
        subscription_id=new_subscription_id,
        price_id="price_enterprise",
        status="active",
        metadata={},
    )
    raw_event = MagicMock()
    raw_event.__getitem__ = MagicMock(
        side_effect=lambda k: {
            "id": f"evt_{random_lower_string()}",
            "data": {"object": {}},
        }.get(k, MagicMock())
    )

    mock_service = MagicMock()
    mock_service.is_pass_price.return_value = False
    mock_service.verify_webhook_signature.return_value = raw_event
    mock_service.parse_webhook_event.return_value = parsed_event
    mock_service.get_tier_for_price.return_value = SubscriptionTier.ENTERPRISE

    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=mock_service
    ):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/webhook",
            content=b"{}",
            headers={"Stripe-Signature": "sig"},
        )
        assert r.status_code == 200

    db.refresh(user)
    assert user.subscription_tier == SubscriptionTier.ENTERPRISE
    assert user.stripe_subscription_id == new_subscription_id


# ── Additional coverage: error paths ─────────────────────────────────────────


def test_create_portal_session_stripe_not_configured(
    client: TestClient, normal_user_token_headers: dict[str, str]
) -> None:
    """Portal session returns 503 when Stripe is not configured."""
    with patch("app.api.routes.subscriptions.get_payment_service", return_value=None):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/portal",
            headers=normal_user_token_headers,
            json={"return_url": "https://example.com/account"},
        )
        assert r.status_code == 503


def test_create_portal_session_customer_not_found(
    client: TestClient, db: Session
) -> None:
    """Portal session returns 404 when customer not found in Stripe."""
    username = random_email()
    password = random_lower_string()
    user_in = UserCreate(email=username, password=password)
    user = crud.create_user(session=db, user_create=user_in)
    user.stripe_customer_id = f"cus_{random_lower_string()[:8]}"
    db.add(user)
    db.commit()
    headers = _login_headers(client, username, password)

    mock_service = MagicMock()
    mock_service.is_pass_price.return_value = False
    mock_service.create_portal_session = AsyncMock(
        side_effect=CustomerNotFoundError("Customer not found")
    )

    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=mock_service
    ):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/portal",
            headers=headers,
            json={"return_url": "https://example.com/account"},
        )
        assert r.status_code == 404
        assert "not found" in r.json()["detail"]


def test_webhook_checkout_no_user_id_in_metadata(client: TestClient) -> None:
    """checkout.session.completed with no user_id skips DB update."""
    session_obj = {"id": "cs_noid", "customer": "cus_333", "subscription": "sub_333"}
    raw_event, parsed_event = _make_webhook_event(
        WebhookEventType.CHECKOUT_COMPLETED.value,
        session_obj,
        {},  # no user_id
    )
    mock_service = MagicMock()
    mock_service.is_pass_price.return_value = False
    mock_service.verify_webhook_signature.return_value = raw_event
    mock_service.parse_webhook_event.return_value = parsed_event

    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=mock_service
    ):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/webhook",
            content=b"{}",
            headers={"Stripe-Signature": "sig"},
        )
        assert r.status_code == 200
        assert r.json()["received"] is True
    mock_service.get_checkout_price_id.assert_not_called()


def test_webhook_checkout_invalid_uuid_user_id(client: TestClient) -> None:
    """checkout.session.completed with invalid UUID user_id logs warning, returns received."""
    session_obj = {"id": "cs_baduuid", "customer": "cus_444", "subscription": "sub_444"}
    raw_event, parsed_event = _make_webhook_event(
        WebhookEventType.CHECKOUT_COMPLETED.value,
        session_obj,
        {"user_id": "not-a-valid-uuid"},
    )
    mock_service = MagicMock()
    mock_service.is_pass_price.return_value = False
    mock_service.verify_webhook_signature.return_value = raw_event
    mock_service.parse_webhook_event.return_value = parsed_event

    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=mock_service
    ):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/webhook",
            content=b"{}",
            headers={"Stripe-Signature": "sig"},
        )
        assert r.status_code == 200
        assert r.json()["received"] is True
    mock_service.get_checkout_price_id.assert_not_called()


def test_webhook_checkout_no_line_items(client: TestClient, db: Session) -> None:
    """checkout.session.completed with no line items logs warning, returns received."""
    username = random_email()
    password = random_lower_string()
    user_in = UserCreate(email=username, password=password)
    user = crud.create_user(session=db, user_create=user_in)
    db.commit()

    session_obj = {"id": "cs_noitems", "customer": "cus_555", "subscription": "sub_555"}
    raw_event, parsed_event = _make_webhook_event(
        WebhookEventType.CHECKOUT_COMPLETED.value,
        session_obj,
        {"user_id": str(user.id)},
    )
    mock_service = MagicMock()
    mock_service.is_pass_price.return_value = False
    mock_service.verify_webhook_signature.return_value = raw_event
    mock_service.parse_webhook_event.return_value = parsed_event
    mock_service.get_checkout_price_id.return_value = None

    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=mock_service
    ):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/webhook",
            content=b"{}",
            headers={"Stripe-Signature": "sig"},
        )
        assert r.status_code == 200

    db.refresh(user)
    assert user.subscription_tier == SubscriptionTier.FREE


def test_cancel_subscription_stripe_not_configured(
    client: TestClient, db: Session
) -> None:
    """Cancel returns 503 when Stripe is not configured."""
    user, username, password = _create_premium_user_with_stripe(db)
    headers = _login_headers(client, username, password)

    with patch("app.api.routes.subscriptions.get_payment_service", return_value=None):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/cancel",
            headers=headers,
        )
        assert r.status_code == 503


def test_cancel_subscription_stripe_error(client: TestClient, db: Session) -> None:
    """Cancel returns 502 when Stripe raises SubscriptionError."""
    user, username, password = _create_premium_user_with_stripe(db)
    headers = _login_headers(client, username, password)

    mock_service = MagicMock()
    mock_service.is_pass_price.return_value = False
    mock_service.cancel_subscription = AsyncMock(
        side_effect=SubscriptionError("Stripe API unavailable")
    )

    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=mock_service
    ):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/cancel",
            headers=headers,
        )
        assert r.status_code == 502
        assert "Failed to cancel subscription" in r.json()["detail"]


# ── Webhook idempotency ───────────────────────────────────────────────────────


def test_webhook_duplicate_event_skips_state_change(
    client: TestClient, db: Session
) -> None:
    """A duplicate Stripe event returns 200 without modifying subscription state."""
    user, _username, _password = _create_premium_user_with_stripe(db)
    shared_event_id = f"evt_{random_lower_string()}"

    # Pre-insert the event as already processed
    db.add(
        ProcessedWebhookEvent(
            stripe_event_id=shared_event_id,
            event_type=WebhookEventType.SUBSCRIPTION_DELETED.value,
        )
    )
    db.commit()

    # Build a deletion event that would downgrade tier — but event_id is duplicate
    parsed_event = WebhookEvent(
        event_type=WebhookEventType.SUBSCRIPTION_DELETED.value,
        customer_id=user.stripe_customer_id,
        subscription_id=user.stripe_subscription_id,
        price_id=None,
        status="canceled",
        metadata={},
    )
    raw_event = MagicMock()
    raw_event.__getitem__ = MagicMock(
        side_effect=lambda k: {
            "id": shared_event_id,
            "data": {"object": {}},
        }.get(k, MagicMock())
    )
    mock_service = MagicMock()
    mock_service.is_pass_price.return_value = False
    mock_service.verify_webhook_signature.return_value = raw_event
    mock_service.parse_webhook_event.return_value = parsed_event

    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=mock_service
    ):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/webhook",
            content=b"{}",
            headers={"Stripe-Signature": "sig"},
        )

    assert r.status_code == 200
    assert r.json()["received"] is True
    # Handler returns before parsing when a duplicate is detected
    mock_service.parse_webhook_event.assert_not_called()
    # Tier must NOT be downgraded — the event was a duplicate
    db.refresh(user)
    assert user.subscription_tier == SubscriptionTier.PREMIUM
    assert user.stripe_subscription_id is not None


def test_webhook_event_recorded_after_processing(
    client: TestClient, db: Session
) -> None:
    """Successfully processed event is stored in processed_webhook_event table."""
    user, _username, _password = _create_premium_user_with_stripe(db)
    unique_event_id = f"evt_{random_lower_string()}"

    parsed_event = WebhookEvent(
        event_type=WebhookEventType.SUBSCRIPTION_DELETED.value,
        customer_id=user.stripe_customer_id,
        subscription_id=None,
        price_id=None,
        status="canceled",
        metadata={},
    )
    raw_event = MagicMock()
    raw_event.__getitem__ = MagicMock(
        side_effect=lambda k: {
            "id": unique_event_id,
            "data": {"object": {}},
        }.get(k, MagicMock())
    )
    mock_service = MagicMock()
    mock_service.is_pass_price.return_value = False
    mock_service.verify_webhook_signature.return_value = raw_event
    mock_service.parse_webhook_event.return_value = parsed_event

    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=mock_service
    ):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/webhook",
            content=b"{}",
            headers={"Stripe-Signature": "sig"},
        )

    assert r.status_code == 200
    db.expire_all()
    record = db.exec(
        sql_select(ProcessedWebhookEvent).where(
            ProcessedWebhookEvent.stripe_event_id == unique_event_id
        )
    ).first()
    assert record is not None
    assert record.event_type == WebhookEventType.SUBSCRIPTION_DELETED.value


def test_webhook_first_delivery_updates_tier_and_records_event(
    client: TestClient, db: Session
) -> None:
    """First delivery updates subscription tier and records the event atomically."""
    username = random_email()
    password = random_lower_string()
    user_in = UserCreate(email=username, password=password)
    user = crud.create_user(session=db, user_create=user_in)
    db.commit()

    unique_event_id = f"evt_{random_lower_string()}"
    session_obj = {
        "id": "cs_idempotent",
        "customer": "cus_idem",
        "subscription": "sub_idem",
    }
    raw_event, parsed_event = _make_webhook_event(
        WebhookEventType.CHECKOUT_COMPLETED.value,
        session_obj,
        {"user_id": str(user.id)},
        event_id=unique_event_id,
    )

    mock_service = MagicMock()
    mock_service.is_pass_price.return_value = False
    mock_service.verify_webhook_signature.return_value = raw_event
    mock_service.parse_webhook_event.return_value = parsed_event
    mock_service.get_checkout_price_id.return_value = "price_premium"
    mock_service.get_tier_for_price.return_value = SubscriptionTier.PREMIUM

    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=mock_service
    ):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/webhook",
            content=b"{}",
            headers={"Stripe-Signature": "sig"},
        )

    assert r.status_code == 200
    db.expire_all()
    db.refresh(user)
    assert user.subscription_tier == SubscriptionTier.PREMIUM
    record = db.exec(
        sql_select(ProcessedWebhookEvent).where(
            ProcessedWebhookEvent.stripe_event_id == unique_event_id
        )
    ).first()
    assert record is not None


# ---------------------------------------------------------------------------
# Buyer Pass (#312)
# ---------------------------------------------------------------------------


def test_subscription_checkout_is_retired(
    client: TestClient, normal_user_token_headers: dict[str, str]
) -> None:
    """New subscriptions are no longer sold."""
    r = client.post(
        f"{settings.API_V1_STR}/subscriptions/checkout",
        headers=normal_user_token_headers,
        json={
            "tier": "premium",
            "success_url": "https://example.com/success",
            "cancel_url": "https://example.com/cancel",
        },
    )
    assert r.status_code == 410


def test_pass_checkout_not_configured(
    client: TestClient, normal_user_token_headers: dict[str, str]
) -> None:
    with patch("app.api.routes.subscriptions.get_payment_service", return_value=None):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/pass/checkout",
            headers=normal_user_token_headers,
            json={},
        )
    assert r.status_code == 503


def test_pass_checkout_builds_redirects_server_side(
    client: TestClient, normal_user_token_headers: dict[str, str]
) -> None:
    mock_service = MagicMock()
    mock_service.create_pass_checkout_session = AsyncMock(
        return_value=CheckoutSessionResult(
            session_id="cs_pass", url="https://checkout.stripe.com/pay/cs_pass"
        )
    )
    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=mock_service
    ):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/pass/checkout",
            headers=normal_user_token_headers,
            json={"return_path": "/evaluate"},
        )
    assert r.status_code == 200
    assert r.json()["url"].startswith("https://checkout.stripe.com/")
    kwargs = mock_service.create_pass_checkout_session.call_args.kwargs
    base = settings.FRONTEND_HOST.rstrip("/")
    assert kwargs["success_url"] == f"{base}/evaluate?pass=success"
    assert kwargs["cancel_url"] == f"{base}/pricing?pass=cancelled"


@pytest.mark.parametrize(
    "path", ["https://evil.example/x", "//evil.example", "evaluate", "/a?b=c"]
)
def test_pass_checkout_rejects_external_return_path(
    client: TestClient, normal_user_token_headers: dict[str, str], path: str
) -> None:
    r = client.post(
        f"{settings.API_V1_STR}/subscriptions/pass/checkout",
        headers=normal_user_token_headers,
        json={"return_path": path},
    )
    assert r.status_code == 422


def _pass_checkout_event(user_id: str, event_id: str) -> tuple[MagicMock, WebhookEvent]:
    return _make_webhook_event(
        WebhookEventType.CHECKOUT_COMPLETED.value,
        {"id": f"cs_{event_id}", "customer": f"cus_{event_id}", "subscription": None},
        {"user_id": user_id},
        event_id=event_id,
    )


def _pass_service(raw_event: MagicMock, parsed: WebhookEvent) -> MagicMock:
    mock_service = MagicMock()
    mock_service.verify_webhook_signature.return_value = raw_event
    mock_service.parse_webhook_event.return_value = parsed
    mock_service.get_checkout_price_id.return_value = "price_pass"
    mock_service.is_pass_price.side_effect = lambda p: p == "price_pass"
    return mock_service


def _post_webhook(client: TestClient, service: MagicMock) -> None:
    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=service
    ):
        r = client.post(
            f"{settings.API_V1_STR}/subscriptions/webhook",
            content=b"{}",
            headers={"Stripe-Signature": "sig"},
        )
    assert r.status_code == 200


def _new_user(db: Session) -> User:
    user = crud.create_user(
        session=db,
        user_create=UserCreate(email=random_email(), password=random_lower_string()),
    )
    db.commit()
    return user


def test_webhook_pass_purchase_grants_12_months_without_tier_change(
    client: TestClient, db: Session
) -> None:
    user = _new_user(db)
    raw, parsed = _pass_checkout_event(str(user.id), f"evt_{random_lower_string()}")
    _post_webhook(client, _pass_service(raw, parsed))

    db.refresh(user)
    assert user.subscription_tier == SubscriptionTier.FREE
    assert user.buyer_pass_expires_at is not None
    days = (user.buyer_pass_expires_at - datetime.now(timezone.utc)).days
    assert 360 <= days <= 366
    assert has_paid_access(user)


def test_webhook_second_pass_extends_from_current_end(
    client: TestClient, db: Session
) -> None:
    user = _new_user(db)
    first_end = datetime.now(timezone.utc) + timedelta(days=100)
    user.buyer_pass_expires_at = first_end
    db.add(user)
    db.commit()

    raw, parsed = _pass_checkout_event(str(user.id), f"evt_{random_lower_string()}")
    _post_webhook(client, _pass_service(raw, parsed))

    db.refresh(user)
    gained = (user.buyer_pass_expires_at - first_end).days
    assert 364 <= gained <= 366


def test_webhook_full_refund_removes_pass(client: TestClient, db: Session) -> None:
    user = _new_user(db)
    user.buyer_pass_expires_at = datetime.now(timezone.utc) + timedelta(days=365)
    db.add(user)
    db.commit()

    raw, parsed = _make_webhook_event(
        WebhookEventType.CHARGE_REFUNDED.value,
        {"id": "ch_1", "customer": "cus_pass", "payment_intent": "pi_1"},
        {},
    )
    parsed.fully_refunded = True
    service = MagicMock()
    service.verify_webhook_signature.return_value = raw
    service.parse_webhook_event.return_value = parsed
    service.get_payment_intent_user_id.return_value = str(user.id)
    _post_webhook(client, service)

    db.refresh(user)
    assert user.buyer_pass_expires_at is None
    assert not has_paid_access(user)


def test_webhook_refund_without_pass_metadata_is_ignored(
    client: TestClient, db: Session
) -> None:
    user = _new_user(db)
    end = datetime.now(timezone.utc) + timedelta(days=200)
    user.buyer_pass_expires_at = end
    db.add(user)
    db.commit()

    raw, parsed = _make_webhook_event(
        WebhookEventType.CHARGE_REFUNDED.value,
        {"id": "ch_2", "customer": "cus_x", "payment_intent": "pi_sub"},
        {},
    )
    parsed.fully_refunded = True
    service = MagicMock()
    service.verify_webhook_signature.return_value = raw
    service.parse_webhook_event.return_value = parsed
    service.get_payment_intent_user_id.return_value = None
    _post_webhook(client, service)

    db.refresh(user)
    assert user.buyer_pass_expires_at is not None


def test_current_subscription_reports_pass(client: TestClient, db: Session) -> None:
    email, password = random_email(), random_lower_string()
    user = crud.create_user(
        session=db, user_create=UserCreate(email=email, password=password)
    )
    user.email_verified = True
    user.buyer_pass_expires_at = datetime.now(timezone.utc) + timedelta(days=30)
    db.add(user)
    db.commit()
    token = client.post(
        f"{settings.API_V1_STR}/login/access-token",
        data={"username": email, "password": password},
    ).json()["access_token"]

    r = client.get(
        f"{settings.API_V1_STR}/subscriptions/current",
        headers={"Authorization": f"Bearer {token}"},
    )
    body = r.json()
    assert body["has_paid_access"] is True
    assert body["buyer_pass_active"] is True
    assert body["has_subscription"] is False

    me = client.get(
        f"{settings.API_V1_STR}/users/me",
        headers={"Authorization": f"Bearer {token}"},
    ).json()
    assert me["has_paid_access"] is True
    assert me["buyer_pass_expires_at"] is not None
