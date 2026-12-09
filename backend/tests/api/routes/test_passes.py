"""Tests for the HeimPath Pass endpoints, webhooks and lifecycle (task #312)."""

import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from dateutil.relativedelta import relativedelta
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlmodel import Session

from app import crud
from app.core.config import settings
from app.models import (
    PassPurchase,
    ProcessedWebhookEvent,
    SubscriptionTier,
    User,
    UserCreate,
    UserPublic,
)
from app.services import pass_service
from app.services.payment_service import (
    CheckoutSessionError,
    CheckoutSessionResult,
    PaymentError,
    WebhookEvent,
    WebhookEventType,
)
from tests.utils.utils import random_email, random_lower_string

API = f"{settings.API_V1_STR}/subscriptions"
# Pinned so checkout's same-origin check doesn't depend on the CI .env
# (CircleCI may leave FRONTEND_HOST empty).
FRONTEND = "http://localhost:5173"
NOW = datetime.now(timezone.utc)
CONSENT_AT = datetime(2026, 12, 1, 10, 30, tzinfo=timezone.utc)


@pytest.fixture
def pass_prices(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "STRIPE_PASS_PRICE_ID", "price_pass")
    monkeypatch.setattr(settings, "PASS_DURATION_MONTHS", 12)
    monkeypatch.delenv("PASS_DURATION_MONTHS", raising=False)


@pytest.fixture(autouse=True)
def frontend_host(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "FRONTEND_HOST", FRONTEND)


@pytest.fixture(autouse=True)
def confirmation_queue():
    """Never reach a real broker; tests assert on what was queued."""
    with patch("app.tasks.email_tasks.send_pass_confirmation_task.delay") as delay:
        yield delay


@pytest.fixture(autouse=True)
def price_matches(request: pytest.FixtureRequest):
    """Stripe price mocks match the displayed price unless a test checks it."""
    from app.services import pass_price_check

    pass_price_check.reset_cache()
    if "real_price_check" in request.fixturenames:
        yield
        return
    with patch("app.api.routes.subscriptions.pass_price_ok", return_value=True):
        yield


@pytest.fixture
def real_price_check() -> None:
    """Opt out of price_matches: exercise the real Stripe price check."""


@pytest.fixture
def lifetime(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "PASS_DURATION_MONTHS", 0)


def _user(db: Session) -> tuple[User, dict[str, str]]:
    email, password = random_email(), random_lower_string()
    user = crud.create_user(
        session=db, user_create=UserCreate(email=email, password=password)
    )
    return user, {"username": email, "password": password}


def _headers(client: TestClient, creds: dict[str, str]) -> dict[str, str]:
    r = client.post(f"{settings.API_V1_STR}/login/access-token", data=creds)
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _aware(value: datetime | None) -> datetime | None:
    if value is not None and value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value


# ── Catalog ──────────────────────────────────────────────────────────────────


def test_catalog_has_the_single_pass(client: TestClient) -> None:
    data = client.get(f"{API}/passes").json()["data"]
    assert len(data) == 1
    (p,) = data
    assert p["code"] == "buyer"
    assert p["name"] == "HeimPath Pass"
    assert p["price_eur_cents"] == 8900
    assert p["tier"] == "premium"
    assert "highlighted" not in p


@pytest.mark.usefixtures("pass_prices")
def test_catalog_reports_duration_and_lifetime(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    (p,) = client.get(f"{API}/passes").json()["data"]
    assert p["duration_months"] == 12 and p["lifetime"] is False
    monkeypatch.setattr(settings, "PASS_DURATION_MONTHS", 0)
    (p,) = client.get(f"{API}/passes").json()["data"]
    assert p["duration_months"] is None and p["lifetime"] is True
    assert "Lifetime access, no renewal" in p["features"]


def test_catalog_features_only_list_what_a_pass_unlocks(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "FEATURE_CONTRACT_EXPLAINER_ENABLED", False)
    (p,) = client.get(f"{API}/passes").json()["data"]
    text = " ".join(p["features"]).lower()
    assert "personalised buying journey and checklists" in text  # gated (#312)
    assert "glossary" not in text and "calculator" not in text  # free tools
    assert "contract" not in text
    assert "ai listing import" in text

    monkeypatch.setattr(settings, "FEATURE_CONTRACT_EXPLAINER_ENABLED", True)
    (p,) = client.get(f"{API}/passes").json()["data"]
    assert any("contract explainer" in f.lower() for f in p["features"])


def test_passes_unavailable_without_stripe(client: TestClient, pass_prices) -> None:  # noqa: ARG001
    with patch("app.api.routes.subscriptions.get_payment_service", return_value=None):
        data = client.get(f"{API}/passes").json()["data"]
    assert not any(p["available"] for p in data)


@pytest.mark.usefixtures("pass_prices")
def test_passes_available_with_stripe_and_price(client: TestClient) -> None:
    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=MagicMock()
    ):
        data = client.get(f"{API}/passes").json()["data"]
    assert all(p["available"] for p in data)


# ── Checkout ─────────────────────────────────────────────────────────────────


def _checkout_body(code: str = "buyer", origin: str = FRONTEND) -> dict:
    return {
        "pass_code": code,
        "success_url": f"{origin}/settings?checkout=success",
        "cancel_url": f"{origin}/pricing",
        "immediate_start_consent": True,
    }


def _checkout(client: TestClient, creds: dict, body: dict, service=None):
    service = service or MagicMock()
    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=service
    ):
        return client.post(
            f"{API}/passes/checkout", headers=_headers(client, creds), json=body
        )


@pytest.mark.usefixtures("pass_prices")
def test_pass_checkout_success(client: TestClient, db: Session) -> None:
    _, creds = _user(db)
    service = MagicMock()
    service.create_pass_checkout_session = AsyncMock(
        return_value=CheckoutSessionResult(session_id="cs_1", url="https://stripe/x")
    )
    r = _checkout(client, creds, _checkout_body(), service)
    assert r.status_code == 200
    assert r.json() == {"session_id": "cs_1", "url": "https://stripe/x"}
    kwargs = service.create_pass_checkout_session.call_args.kwargs
    assert kwargs["price_id"] == "price_pass"
    assert kwargs["pass_code"] == "buyer"
    consent_at = kwargs["immediate_start_consent_at"]
    assert abs(consent_at - datetime.now(timezone.utc)) < timedelta(minutes=1)


@pytest.mark.usefixtures("pass_prices")
def test_pass_checkout_requires_immediate_start_consent(
    client: TestClient, db: Session
) -> None:
    """BGB §356(4): no checkout without the explicit consent checkbox."""
    _, creds = _user(db)
    service = MagicMock()
    service.create_pass_checkout_session = AsyncMock()
    body = _checkout_body()
    body["immediate_start_consent"] = False
    r = _checkout(client, creds, body, service)
    assert r.status_code == 422
    assert "withdrawal" in r.json()["detail"]
    del body["immediate_start_consent"]
    assert _checkout(client, creds, body, service).status_code == 422
    service.create_pass_checkout_session.assert_not_called()


@pytest.mark.usefixtures("pass_prices")
def test_pass_checkout_defaults_to_the_pass(client: TestClient, db: Session) -> None:
    _, creds = _user(db)
    service = MagicMock()
    service.create_pass_checkout_session = AsyncMock(
        return_value=CheckoutSessionResult(session_id="cs_2", url="https://stripe/y")
    )
    body = _checkout_body()
    del body["pass_code"]
    assert _checkout(client, creds, body, service).status_code == 200


@pytest.mark.usefixtures("pass_prices")
def test_pass_checkout_allowed_while_timed_pass_active(
    client: TestClient, db: Session
) -> None:
    """Buying again extends the pass; only lifetime holders are blocked."""
    user, creds = _user(db)
    user.pass_code = "buyer"
    user.pass_expires_at = NOW + timedelta(days=30)
    db.add(user)
    db.commit()
    service = MagicMock()
    service.create_pass_checkout_session = AsyncMock(
        return_value=CheckoutSessionResult(session_id="cs_3", url="https://stripe/z")
    )
    assert _checkout(client, creds, _checkout_body(), service).status_code == 200


@pytest.mark.usefixtures("pass_prices", "lifetime")
def test_pass_checkout_blocked_for_lifetime_holder(
    client: TestClient, db: Session
) -> None:
    user, creds = _user(db)
    user.pass_code = "buyer"
    user.pass_expires_at = None
    db.add(user)
    db.commit()
    r = _checkout(client, creds, _checkout_body())
    assert r.status_code == 409
    assert r.json()["detail"] == "You already have lifetime access."
    current = client.get(f"{API}/current", headers=_headers(client, creds)).json()
    assert current["pass_lifetime"] is True
    assert current["pass_code"] == "buyer"
    assert current["pass_expires_at"] is None


@pytest.mark.usefixtures("pass_prices")
def test_pass_checkout_blocked_for_legacy_subscriber(
    client: TestClient, db: Session
) -> None:
    user, creds = _user(db)
    user.subscription_tier = SubscriptionTier.PREMIUM
    user.stripe_subscription_id = f"sub_{uuid.uuid4().hex[:10]}"
    db.add(user)
    db.commit()
    r = _checkout(client, creds, _checkout_body())
    assert r.status_code == 409
    assert "subscription" in r.json()["detail"]
    current = client.get(f"{API}/current", headers=_headers(client, creds)).json()
    assert current["has_legacy_subscription"] is True


@pytest.mark.usefixtures("pass_prices")
def test_pass_checkout_rejects_foreign_redirect(
    client: TestClient, db: Session
) -> None:
    _, creds = _user(db)
    r = _checkout(client, creds, _checkout_body(origin="https://evil.example"))
    assert r.status_code == 400


def test_pass_checkout_without_price_is_unavailable(
    client: TestClient, db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "STRIPE_PASS_PRICE_ID", None)
    _, creds = _user(db)
    assert _checkout(client, creds, _checkout_body()).status_code == 503


@pytest.mark.usefixtures("pass_prices")
def test_pass_checkout_unknown_code_is_422(client: TestClient, db: Session) -> None:
    _, creds = _user(db)
    r = client.post(
        f"{API}/passes/checkout",
        headers=_headers(client, creds),
        json=_checkout_body("platinum"),
    )
    assert r.status_code == 422


@pytest.mark.usefixtures("pass_prices")
def test_pass_checkout_stripe_error_is_502(client: TestClient, db: Session) -> None:
    _, creds = _user(db)
    service = MagicMock()
    service.create_pass_checkout_session = AsyncMock(
        side_effect=CheckoutSessionError("boom")
    )
    r = _checkout(client, creds, _checkout_body(), service)
    assert r.status_code == 502
    assert "boom" not in r.json()["detail"]


def test_pass_checkout_requires_auth(client: TestClient) -> None:
    assert (
        client.post(f"{API}/passes/checkout", json=_checkout_body()).status_code == 401
    )


# ── Webhooks ─────────────────────────────────────────────────────────────────


def _send(
    client: TestClient,
    event_type: str,
    obj: dict,
    parsed_kwargs: dict,
    price_id: str | None = "price_pass",
    price_error: bool = False,
    event_id: str | None = None,
    created: datetime | None = None,
    intent_metadata: dict | Exception | None = None,
    dispute_status_now: str = "needs_response",
):
    raw = MagicMock()
    eid = event_id or f"evt_{random_lower_string()}"
    stamp = int((created or datetime.now(timezone.utc)).timestamp())
    raw.__getitem__ = MagicMock(
        side_effect=lambda k: {"id": eid, "data": {"object": obj}, "created": stamp}[k]
    )
    parsed = WebhookEvent(
        event_type=event_type,
        customer_id=obj.get("customer"),
        subscription_id=None,
        price_id=None,
        status=None,
        **({"created_at": created} if created else {}),
        **parsed_kwargs,
    )
    service = MagicMock()
    service.verify_webhook_signature.return_value = raw
    service.get_dispute_status.return_value = dispute_status_now
    service.parse_webhook_event.return_value = parsed
    # Refunds and disputes that match no purchase look the intent up: by
    # default it is a pass payment (so it is retried).
    if isinstance(intent_metadata, Exception):
        service.get_payment_intent_metadata.side_effect = intent_metadata
    else:
        service.get_payment_intent_metadata.return_value = (
            {"pass_code": "buyer"} if intent_metadata is None else intent_metadata
        )
    if price_error:
        service.get_checkout_price_id.side_effect = PaymentError("stripe down")
    else:
        service.get_checkout_price_id.return_value = price_id
    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=service
    ):
        return client.post(
            f"{API}/webhook", content=b"{}", headers={"Stripe-Signature": "sig"}
        )


def _checkout_event(
    client: TestClient,
    user: User,
    session_id: str,
    price_id: str = "price_pass",
    payment_status: str = "paid",
    event_type: str = WebhookEventType.CHECKOUT_COMPLETED.value,
    metadata: dict | None = None,
    **kwargs,
):
    # Ledger rows outlive test users (SET NULL), so IDs must be unique per user.
    return _send(
        client,
        event_type,
        {
            "id": f"{session_id}_{user.id.hex[:8]}",
            "customer": f"cus_{session_id}_{user.id.hex[:8]}",
        },
        {
            "metadata": {
                "user_id": str(user.id),
                "pass_code": "buyer",
                "immediate_start_consent_at": CONSENT_AT.isoformat(),
                **(metadata or {}),
            },
            "mode": "payment",
            "payment_status": payment_status,
            "payment_intent_id": f"pi_{session_id}_{user.id.hex[:8]}",
            "amount_total": 8900,
            "currency": "eur",
        },
        price_id=price_id,
        **kwargs,
    )


def _intent(user: User, session_id: str) -> str:
    return f"pi_{session_id}_{user.id.hex[:8]}"


@pytest.mark.usefixtures("pass_prices")
def test_webhook_grants_pass_from_verified_price(
    client: TestClient, db: Session
) -> None:
    user, creds = _user(db)
    assert _checkout_event(client, user, "cs_grant").status_code == 200
    db.refresh(user)
    assert user.pass_code == "buyer"
    assert user.subscription_tier == SubscriptionTier.FREE  # legacy column untouched
    expires = _aware(user.pass_expires_at)
    assert expires is not None
    expected = NOW + relativedelta(months=12)
    assert abs(expires - expected) < timedelta(minutes=5)
    purchase = db.execute(
        select(PassPurchase).where(PassPurchase.user_id == user.id)
    ).scalar_one()
    assert _aware(purchase.immediate_start_consent_at) == CONSENT_AT

    me = client.get(
        f"{settings.API_V1_STR}/users/me", headers=_headers(client, creds)
    ).json()
    assert me["subscription_tier"] == "premium"
    assert me["pass_code"] == "buyer"


@pytest.mark.usefixtures("pass_prices")
def test_webhook_price_lookup_failure_is_retried_not_dropped(
    client: TestClient, db: Session
) -> None:
    """HIGH 1: a Stripe error answers 5xx and records nothing, so Stripe retries."""
    user, _ = _user(db)
    evt = f"evt_r_{uuid.uuid4().hex}"
    r = _checkout_event(client, user, "cs_retry", price_error=True, event_id=evt)
    assert r.status_code == 503
    db.refresh(user)
    assert user.pass_code is None
    assert (
        db.execute(
            select(ProcessedWebhookEvent).where(
                ProcessedWebhookEvent.stripe_event_id == evt
            )
        ).first()
        is None
    )
    # Stripe retries the same event; this time the lookup works.
    r = _checkout_event(client, user, "cs_retry", event_id=evt)
    assert r.status_code == 200
    db.refresh(user)
    assert user.pass_code == "buyer"


@pytest.mark.usefixtures("pass_prices")
def test_webhook_duplicate_event_id_is_applied_once(
    client: TestClient, db: Session
) -> None:
    user, _ = _user(db)
    evt = f"evt_d_{uuid.uuid4().hex}"
    _checkout_event(client, user, "cs_dup_evt", event_id=evt)
    db.refresh(user)
    first = user.pass_expires_at
    _checkout_event(client, user, "cs_dup_evt_other", event_id=evt)
    db.refresh(user)
    assert user.pass_expires_at == first
    rows = db.execute(select(PassPurchase).where(PassPurchase.user_id == user.id)).all()
    assert len(rows) == 1


@pytest.mark.usefixtures("pass_prices")
def test_webhook_is_idempotent_per_checkout_session(
    client: TestClient, db: Session
) -> None:
    user, _ = _user(db)
    _checkout_event(client, user, "cs_dupe")
    db.refresh(user)
    first = user.pass_expires_at
    _checkout_event(
        client,
        user,
        "cs_dupe",
        event_type=WebhookEventType.CHECKOUT_ASYNC_PAYMENT_SUCCEEDED.value,
    )
    db.refresh(user)
    assert user.pass_expires_at == first
    rows = db.execute(select(PassPurchase).where(PassPurchase.user_id == user.id)).all()
    assert len(rows) == 1


@pytest.mark.usefixtures("pass_prices")
def test_async_payment_succeeded_after_unpaid_completed(
    client: TestClient, db: Session
) -> None:
    user, _ = _user(db)
    _checkout_event(client, user, "cs_sepa", payment_status="unpaid")
    db.refresh(user)
    assert user.pass_code is None
    _checkout_event(
        client,
        user,
        "cs_sepa",
        event_type=WebhookEventType.CHECKOUT_ASYNC_PAYMENT_SUCCEEDED.value,
    )
    db.refresh(user)
    assert user.pass_code == "buyer"


@pytest.mark.usefixtures("pass_prices")
def test_webhook_metadata_cannot_stand_in_for_the_price(
    client: TestClient, db: Session
) -> None:
    """Metadata says "buyer" but no line item: nothing is granted."""
    user, _ = _user(db)
    r = _checkout_event(client, user, "cs_noitems", price_id=None)
    assert r.status_code == 200
    db.refresh(user)
    assert user.pass_code is None


@pytest.mark.usefixtures("pass_prices")
def test_webhook_non_pass_price_is_acknowledged_and_dropped(
    client: TestClient, db: Session
) -> None:
    user, _ = _user(db)
    r = _checkout_event(client, user, "cs_other", price_id="price_unknown")
    assert r.status_code == 200
    db.refresh(user)
    assert user.pass_code is None


@pytest.mark.usefixtures("pass_prices")
def test_full_refund_revokes_and_partial_keeps(client: TestClient, db: Session) -> None:
    user, creds = _user(db)
    _checkout_event(client, user, "cs_part")
    _send(
        client,
        WebhookEventType.CHARGE_REFUNDED.value,
        {"id": "ch_p"},
        {"metadata": {}, "payment_intent_id": _intent(user, "cs_part")},
    )
    db.refresh(user)
    assert user.pass_code == "buyer"

    _send(
        client,
        WebhookEventType.CHARGE_REFUNDED.value,
        {"id": "ch_f"},
        {
            "metadata": {},
            "payment_intent_id": _intent(user, "cs_part"),
            "fully_refunded": True,
        },
    )
    db.refresh(user)
    assert user.pass_code is None and user.pass_expires_at is None
    me = client.get(
        f"{settings.API_V1_STR}/users/me", headers=_headers(client, creds)
    ).json()
    assert me["subscription_tier"] == "free"


@pytest.mark.usefixtures("pass_prices")
def test_dispute_suspends_then_restores_when_won(
    client: TestClient, db: Session
) -> None:
    user, _ = _user(db)
    _checkout_event(client, user, "cs_dw")
    intent = _intent(user, "cs_dw")
    _send(
        client,
        WebhookEventType.CHARGE_DISPUTE_CREATED.value,
        {"id": "dp_1"},
        {"metadata": {}, "payment_intent_id": intent},
    )
    db.refresh(user)
    assert user.pass_code is None
    _send(
        client,
        WebhookEventType.CHARGE_DISPUTE_CLOSED.value,
        {"id": "dp_1"},
        {"metadata": {}, "payment_intent_id": intent, "dispute_status": "won"},
    )
    db.refresh(user)
    assert user.pass_code == "buyer"


@pytest.mark.usefixtures("pass_prices")
def test_dispute_lost_keeps_pass_revoked(client: TestClient, db: Session) -> None:
    user, _ = _user(db)
    _checkout_event(client, user, "cs_dl")
    intent = _intent(user, "cs_dl")
    for event_type, extra in (
        (WebhookEventType.CHARGE_DISPUTE_CREATED.value, {}),
        (WebhookEventType.CHARGE_DISPUTE_CLOSED.value, {"dispute_status": "lost"}),
    ):
        _send(
            client,
            event_type,
            {"id": "dp_2"},
            {"metadata": {}, "payment_intent_id": intent, **extra},
        )
    db.refresh(user)
    assert user.pass_code is None
    purchase = db.execute(
        select(PassPurchase).where(PassPurchase.stripe_payment_intent_id == intent)
    ).scalar_one()
    db.refresh(purchase)
    assert purchase.refunded_at is not None and purchase.disputed_at is None


# ── Extending and lifetime ───────────────────────────────────────────────────


def _purchase(db: Session, user: User, months: int | None, at: datetime) -> None:
    db.add(
        PassPurchase(
            id=uuid.uuid4(),
            user_id=user.id,
            pass_code="buyer",
            duration_months=months,
            amount_cents=8900,
            currency="eur",
            stripe_checkout_session_id=f"cs_{uuid.uuid4().hex}",
            purchased_at=at,
        )
    )
    db.commit()


def _recompute(db: Session, user: User, now: datetime) -> None:
    locked = pass_service.lock_user(db, user.id)
    assert locked is not None
    pass_service.recompute_user_pass(db, locked, now)
    db.commit()
    db.refresh(user)


def test_buying_again_extends_from_current_end(db: Session) -> None:
    user, _ = _user(db)
    start = NOW - timedelta(days=100)
    _purchase(db, user, 12, start)
    _purchase(db, user, 12, NOW - timedelta(days=1))
    _recompute(db, user, NOW)
    assert user.pass_code == "buyer"
    # The second year starts when the first ends, not on the purchase date.
    assert _aware(user.pass_expires_at) == start + relativedelta(months=24)


def test_buying_after_expiry_starts_fresh(db: Session) -> None:
    user, _ = _user(db)
    old = NOW - relativedelta(months=14)
    _purchase(db, user, 12, old)
    again = NOW - timedelta(days=1)
    _purchase(db, user, 12, again)
    _recompute(db, user, NOW)
    assert _aware(user.pass_expires_at) == again + relativedelta(months=12)


def test_calendar_months_not_30_day_blocks(db: Session) -> None:
    user, _ = _user(db)
    start = datetime(2026, 1, 31, 12, tzinfo=timezone.utc)
    _purchase(db, user, 1, start)
    _recompute(db, user, start)
    assert _aware(user.pass_expires_at) == datetime(
        2026, 2, 28, 12, tzinfo=timezone.utc
    )


def test_stored_duration_wins_over_current_setting(
    db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Switching to lifetime later never changes what someone already bought."""
    user, _ = _user(db)
    start = NOW - timedelta(days=1)
    _purchase(db, user, 12, start)
    monkeypatch.setattr(settings, "PASS_DURATION_MONTHS", 0)
    _recompute(db, user, NOW)
    assert _aware(user.pass_expires_at) == start + relativedelta(months=12)


def test_lifetime_purchase_has_no_end(db: Session) -> None:
    user, _ = _user(db)
    _purchase(db, user, 12, NOW - timedelta(days=400))  # expired timed pass
    _purchase(db, user, None, NOW - timedelta(days=1))
    _recompute(db, user, NOW)
    assert user.pass_code == "buyer"
    assert user.pass_expires_at is None
    assert pass_service.has_lifetime_pass(user)


@pytest.mark.usefixtures("pass_prices", "lifetime")
def test_webhook_grants_lifetime_access(client: TestClient, db: Session) -> None:
    user, creds = _user(db)
    assert _checkout_event(client, user, "cs_life").status_code == 200
    db.refresh(user)
    assert user.pass_code == "buyer"
    assert user.pass_expires_at is None
    purchase = db.execute(
        select(PassPurchase).where(PassPurchase.user_id == user.id)
    ).scalar_one()
    assert purchase.duration_months is None
    me = client.get(
        f"{settings.API_V1_STR}/users/me", headers=_headers(client, creds)
    ).json()
    assert me["subscription_tier"] == "premium"
    assert me["pass_expires_at"] is None


@pytest.mark.usefixtures("pass_prices")
def test_webhook_grants_lifetime_when_env_is_empty(
    client: TestClient, db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PASS_DURATION_MONTHS", "")
    user, _ = _user(db)
    _checkout_event(client, user, "cs_life_env")
    db.refresh(user)
    assert user.pass_code == "buyer" and user.pass_expires_at is None


@pytest.mark.usefixtures("pass_prices", "lifetime")
def test_lifetime_refund_revokes(client: TestClient, db: Session) -> None:
    user, _ = _user(db)
    _checkout_event(client, user, "cs_life_ref")
    _send(
        client,
        WebhookEventType.CHARGE_REFUNDED.value,
        {"id": "ch_l"},
        {
            "metadata": {},
            "payment_intent_id": _intent(user, "cs_life_ref"),
            "fully_refunded": True,
        },
    )
    db.refresh(user)
    assert user.pass_code is None and user.pass_expires_at is None


# ── Expiry job (LOW 10) ──────────────────────────────────────────────────────


def _db_user(db: Session, code: str | None, expires_in: timedelta | None) -> User:
    user, _ = _user(db)
    user.pass_code = code
    if expires_in is not None:
        user.pass_expires_at = NOW + expires_in
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def test_expiry_job_clears_expired_and_reminds_once(db: Session) -> None:
    expired = _db_user(db, "buyer", timedelta(days=-1))
    soon = _db_user(db, "buyer", timedelta(days=10))
    later = _db_user(db, "buyer", timedelta(days=60))
    lifetime_user = _db_user(db, "buyer", None)

    with patch("app.services.notification_service.create_notification") as notify:
        pass_service.process_pass_expiries(db)
        reminded = {c.kwargs["user_id"] for c in notify.call_args_list}
        assert soon.id in reminded
        assert later.id not in reminded and expired.id not in reminded
        assert lifetime_user.id not in reminded
        title = next(
            c.kwargs["title"]
            for c in notify.call_args_list
            if c.kwargs["user_id"] == soon.id
        )
        assert "ends on" in title

        notify.reset_mock()
        pass_service.process_pass_expiries(db)
        assert soon.id not in {c.kwargs["user_id"] for c in notify.call_args_list}

    db.refresh(expired)
    assert expired.pass_code is None
    db.refresh(lifetime_user)
    assert lifetime_user.pass_code == "buyer"  # lifetime access is never expired


def test_reminder_claim_is_atomic(db: Session) -> None:
    user = _db_user(db, "buyer", timedelta(days=5))
    assert pass_service._claim_reminder(db, user.id, NOW) is True
    assert pass_service._claim_reminder(db, user.id, NOW) is False


# ── Ledger retention (MEDIUM 7) ──────────────────────────────────────────────


def test_account_deletion_keeps_anonymised_purchases(db: Session) -> None:
    user, _ = _user(db)
    _purchase(db, user, 12, NOW)
    purchase_id = db.execute(
        select(PassPurchase.id).where(PassPurchase.user_id == user.id)
    ).scalar_one()
    db.delete(user)
    db.commit()
    row = db.get(PassPurchase, purchase_id)
    db.refresh(row)
    assert row is not None and row.user_id is None


# ── UserPublic (LOW 13) ──────────────────────────────────────────────────────


def test_user_public_hides_expired_pass() -> None:
    public = UserPublic(
        id=uuid.uuid4(),
        email="x@example.com",
        pass_code="buyer",
        pass_expires_at=NOW - timedelta(days=1),
    )
    assert public.subscription_tier == SubscriptionTier.FREE
    assert public.pass_code is None
    assert public.pass_expires_at is not None


def test_user_public_reports_superuser_as_top_tier() -> None:
    public = UserPublic(id=uuid.uuid4(), email="a@example.com", is_superuser=True)
    assert public.subscription_tier == SubscriptionTier.ENTERPRISE


def test_user_public_reports_lifetime_pass() -> None:
    public = UserPublic(id=uuid.uuid4(), email="l@example.com", pass_code="buyer")
    assert public.subscription_tier == SubscriptionTier.PREMIUM
    assert public.pass_code == "buyer"


# ── Journeys and viewings are pass features ─────────────────────────────────

_GATED = [
    ("post", "/journeys/"),
    ("patch", f"/journeys/{uuid.uuid4()}"),
    ("post", "/viewings"),
    ("patch", f"/viewings/{uuid.uuid4()}"),
]


@pytest.mark.parametrize(("method", "path"), _GATED)
def test_journey_and_viewing_changes_need_the_pass(
    client: TestClient, db: Session, method: str, path: str
) -> None:
    _, creds = _user(db)
    r = client.request(
        method.upper(),
        f"{settings.API_V1_STR}{path}",
        headers=_headers(client, creds),
        json={},
    )
    assert r.status_code == 402
    assert r.json()["detail"]["code"] == "pass_required"


@pytest.mark.parametrize("path", ["/journeys/", "/viewings"])
def test_reading_stays_open_without_a_pass(
    client: TestClient, db: Session, path: str
) -> None:
    """GDPR: people without a pass can still see their own data."""
    _, creds = _user(db)
    r = client.get(f"{settings.API_V1_STR}{path}", headers=_headers(client, creds))
    assert r.status_code == 200


def test_expired_pass_reads_but_cannot_change_journeys(
    client: TestClient, db: Session
) -> None:
    user, creds = _user(db)
    user.pass_code = "buyer"
    user.pass_expires_at = NOW - timedelta(days=1)
    db.add(user)
    db.commit()
    headers = _headers(client, creds)
    url = f"{settings.API_V1_STR}/journeys/"
    assert client.get(url, headers=headers).status_code == 200
    assert client.post(url, headers=headers, json={}).status_code == 402


def test_export_includes_journeys_and_viewings_without_a_pass(
    client: TestClient, db: Session
) -> None:
    from app.models.journey import Journey
    from app.models.viewing import PropertyViewing

    user, creds = _user(db)
    db.add(Journey(user_id=user.id, title="Export journey"))
    db.add(
        PropertyViewing(
            user_id=user.id,
            address="Sonnenallee 1, Berlin",
            notes="Damp in the cellar",
            checklist_data=[{"id": "c", "label": "Cellar", "items": []}],
        )
    )
    db.commit()
    r = client.get(
        f"{settings.API_V1_STR}/users/me/export", headers=_headers(client, creds)
    )
    assert r.status_code == 200
    data = r.json()
    assert [j["title"] for j in data["journeys"]] == ["Export journey"]
    assert data["journeys"][0]["steps"] == []
    assert "user_id" not in data["journeys"][0]
    assert data["property_viewings"][0]["notes"] == "Damp in the cellar"
    assert data["property_viewings"][0]["checklist_data"][0]["label"] == "Cellar"


@pytest.mark.parametrize("path", ["/journeys/", "/viewings"])
def test_delete_stays_open_without_a_pass(
    client: TestClient, db: Session, path: str
) -> None:
    """People without a pass can still remove their own data."""
    _, creds = _user(db)
    r = client.delete(
        f"{settings.API_V1_STR}{path.rstrip('/')}/{uuid.uuid4()}",
        headers=_headers(client, creds),
    )
    assert r.status_code == 404  # reached the route: not 402


@pytest.mark.parametrize("who", ["pass", "legacy", "superuser"])
def test_paid_users_reach_journeys(client: TestClient, db: Session, who: str) -> None:
    user, creds = _user(db)
    if who == "pass":
        user.pass_code = "buyer"
        user.pass_expires_at = NOW + timedelta(days=30)
    elif who == "legacy":
        user.subscription_tier = SubscriptionTier.PREMIUM
    else:
        user.is_superuser = True
    db.add(user)
    db.commit()
    headers = _headers(client, creds)
    assert (
        client.get(f"{settings.API_V1_STR}/journeys/", headers=headers).status_code
        == 200
    )
    assert (
        client.get(f"{settings.API_V1_STR}/viewings", headers=headers).status_code
        == 200
    )


# ── Re-review: dispute statuses, ordering, metadata, confirmation ───────────


def _dispute(client, user, session_id, event_type, status_, **kwargs):
    return _send(
        client,
        event_type,
        {"id": f"dp_{uuid.uuid4().hex[:8]}"},
        {
            "metadata": {},
            "payment_intent_id": _intent(user, session_id),
            "dispute_status": status_,
        },
        **kwargs,
    )


def _event_recorded(db: Session, event_id: str) -> bool:
    return (
        db.execute(
            select(ProcessedWebhookEvent).where(
                ProcessedWebhookEvent.stripe_event_id == event_id
            )
        ).first()
        is not None
    )


@pytest.mark.usefixtures("pass_prices")
def test_inquiry_does_not_suspend_and_warning_closed_restores(
    client: TestClient, db: Session
) -> None:
    user, _ = _user(db)
    _checkout_event(client, user, "cs_inq")
    created = WebhookEventType.CHARGE_DISPUTE_CREATED.value
    closed = WebhookEventType.CHARGE_DISPUTE_CLOSED.value

    # An inquiry (warning_*) keeps access.
    r = _dispute(client, user, "cs_inq", created, "warning_needs_response")
    assert r.status_code == 200
    db.refresh(user)
    assert user.pass_code == "buyer"
    # warning_closed with no suspension is a no-op, not a retry.
    assert _dispute(client, user, "cs_inq", closed, "warning_closed").status_code == 200
    db.refresh(user)
    assert user.pass_code == "buyer"


@pytest.mark.usefixtures("pass_prices")
def test_warning_closed_restores_a_suspended_pass(
    client: TestClient, db: Session
) -> None:
    user, _ = _user(db)
    _checkout_event(client, user, "cs_wc")
    _dispute(
        client,
        user,
        "cs_wc",
        WebhookEventType.CHARGE_DISPUTE_CREATED.value,
        "needs_response",
    )
    db.refresh(user)
    assert user.pass_code is None
    _dispute(
        client,
        user,
        "cs_wc",
        WebhookEventType.CHARGE_DISPUTE_CLOSED.value,
        "warning_closed",
    )
    db.refresh(user)
    assert user.pass_code == "buyer"


@pytest.mark.usefixtures("pass_prices")
def test_dispute_closed_with_other_status_is_ignored(
    client: TestClient, db: Session
) -> None:
    user, _ = _user(db)
    _checkout_event(client, user, "cs_oth")
    _dispute(
        client,
        user,
        "cs_oth",
        WebhookEventType.CHARGE_DISPUTE_CREATED.value,
        "needs_response",
    )
    r = _dispute(
        client,
        user,
        "cs_oth",
        WebhookEventType.CHARGE_DISPUTE_CLOSED.value,
        "under_review",
    )
    assert r.status_code == 200
    db.refresh(user)
    assert user.pass_code is None  # still suspended


@pytest.mark.usefixtures("pass_prices")
def test_dispute_lost_without_suspension_revokes(
    client: TestClient, db: Session
) -> None:
    user, _ = _user(db)
    _checkout_event(client, user, "cs_lost2")
    r = _dispute(
        client, user, "cs_lost2", WebhookEventType.CHARGE_DISPUTE_CLOSED.value, "lost"
    )
    assert r.status_code == 200
    db.refresh(user)
    assert user.pass_code is None


@pytest.mark.usefixtures("pass_prices")
def test_won_before_created_is_retried(client: TestClient, db: Session) -> None:
    user, _ = _user(db)
    _checkout_event(client, user, "cs_order")
    evt = f"evt_w_{uuid.uuid4().hex}"
    r = _dispute(
        client,
        user,
        "cs_order",
        WebhookEventType.CHARGE_DISPUTE_CLOSED.value,
        "won",
        event_id=evt,
    )
    assert r.status_code == 503
    assert not _event_recorded(db, evt)


@pytest.mark.parametrize(
    ("event_type", "extra"),
    [
        (WebhookEventType.CHARGE_REFUNDED.value, {"fully_refunded": True}),
        (
            WebhookEventType.CHARGE_DISPUTE_CREATED.value,
            {"dispute_status": "needs_response"},
        ),
        (WebhookEventType.CHARGE_DISPUTE_CLOSED.value, {"dispute_status": "lost"}),
    ],
)
def test_unmatched_event_is_retried_until_three_days_old(
    client: TestClient, db: Session, event_type: str, extra: dict
) -> None:
    intent = f"pi_unknown_{uuid.uuid4().hex}"
    fresh = f"evt_f_{uuid.uuid4().hex}"
    r = _send(
        client,
        event_type,
        {"id": "x"},
        {"metadata": {}, "payment_intent_id": intent, **extra},
        event_id=fresh,
    )
    assert r.status_code == 503
    assert not _event_recorded(db, fresh)

    old = f"evt_o_{uuid.uuid4().hex}"
    r = _send(
        client,
        event_type,
        {"id": "x"},
        {"metadata": {}, "payment_intent_id": intent, **extra},
        event_id=old,
        created=NOW - timedelta(days=4),
    )
    assert r.status_code == 200
    assert _event_recorded(db, old)


@pytest.mark.usefixtures("pass_prices")
@pytest.mark.parametrize(
    ("raw", "expected"), [("6", 6), ("lifetime", None), (None, 12), ("junk", 12)]
)
def test_grant_uses_duration_from_checkout_metadata(
    client: TestClient, db: Session, raw: str | None, expected: int | None
) -> None:
    user, _ = _user(db)
    metadata = {} if raw is None else {"duration_months": raw}
    _checkout_event(client, user, "cs_dur", metadata=metadata)
    purchase = db.execute(
        select(PassPurchase).where(PassPurchase.user_id == user.id)
    ).scalar_one()
    assert purchase.duration_months == expected


@pytest.mark.usefixtures("pass_prices")
def test_lifetime_holder_double_purchase_is_flagged(
    client: TestClient, db: Session, superuser_token_headers: dict[str, str]
) -> None:
    user, _ = _user(db)
    _checkout_event(client, user, "cs_lt1", metadata={"duration_months": "lifetime"})
    _checkout_event(client, user, "cs_lt2", metadata={"duration_months": "lifetime"})
    rows = (
        db.execute(
            select(PassPurchase)
            .where(PassPurchase.user_id == user.id)
            .order_by(PassPurchase.purchased_at)
        )
        .scalars()
        .all()
    )
    assert [r.flagged_reason for r in rows] == [None, "duplicate_lifetime"]
    db.refresh(user)
    assert user.pass_code == "buyer" and user.pass_expires_at is None

    flagged = client.get(
        f"{settings.API_V1_STR}/admin/pass-purchases/flagged",
        headers=superuser_token_headers,
    )
    assert flagged.status_code == 200
    assert str(rows[1].id) in {f["id"] for f in flagged.json()}


@pytest.mark.usefixtures("pass_prices")
def test_new_purchase_queues_one_confirmation(
    client: TestClient, db: Session, confirmation_queue: MagicMock
) -> None:
    user, _ = _user(db)
    _checkout_event(client, user, "cs_conf")
    _checkout_event(
        client,
        user,
        "cs_conf",
        event_type=WebhookEventType.CHECKOUT_ASYNC_PAYMENT_SUCCEEDED.value,
    )
    purchase = db.execute(
        select(PassPurchase).where(PassPurchase.user_id == user.id)
    ).scalar_one()
    confirmation_queue.assert_called_once_with(str(purchase.id))


@pytest.mark.usefixtures("pass_prices")
def test_broker_outage_does_not_fail_the_webhook(
    client: TestClient, db: Session, confirmation_queue: MagicMock
) -> None:
    confirmation_queue.side_effect = ConnectionError("broker down")
    user, _ = _user(db)
    assert _checkout_event(client, user, "cs_broker").status_code == 200
    db.refresh(user)
    assert user.pass_code == "buyer"


@pytest.mark.usefixtures("pass_prices")
def test_checkout_payment_error_is_502_and_tax_error_is_503(
    client: TestClient, db: Session
) -> None:
    from app.services.payment_service import StripeTaxNotActiveError

    _, creds = _user(db)
    for error, code in (
        (PaymentError("breaker open"), 502),
        (StripeTaxNotActiveError("no tax"), 503),
    ):
        service = MagicMock()
        service.create_pass_checkout_session = AsyncMock(side_effect=error)
        r = _checkout(client, creds, _checkout_body(), service)
        assert r.status_code == code
        assert "breaker" not in r.json()["detail"]
        assert "no tax" not in r.json()["detail"]


@pytest.mark.usefixtures("pass_prices")
def test_checkout_persists_customer_and_sends_duration(
    client: TestClient, db: Session
) -> None:
    user, creds = _user(db)
    customer = f"cus_new_{uuid.uuid4().hex[:10]}"
    service = MagicMock()
    service.create_pass_checkout_session = AsyncMock(
        return_value=CheckoutSessionResult(
            session_id="cs_c", url="https://stripe/c", customer_id=customer
        )
    )
    assert _checkout(client, creds, _checkout_body(), service).status_code == 200
    assert (
        service.create_pass_checkout_session.call_args.kwargs["duration_months"] == 12
    )
    db.refresh(user)
    assert user.stripe_customer_id == customer


def test_admin_withdrawal_ends_the_pass(
    client: TestClient, db: Session, superuser_token_headers: dict[str, str]
) -> None:
    user, _ = _user(db)
    intent = f"pi_wd_{uuid.uuid4().hex}"
    purchase = PassPurchase(
        id=uuid.uuid4(),
        user_id=user.id,
        pass_code="buyer",
        duration_months=12,
        amount_cents=8900,
        currency="eur",
        stripe_checkout_session_id=f"cs_{uuid.uuid4().hex}",
        stripe_payment_intent_id=intent,
        purchased_at=NOW - timedelta(days=3),
    )
    db.add(purchase)
    db.commit()
    _recompute(db, user, NOW)
    assert user.pass_code == "buyer"

    url = f"{settings.API_V1_STR}/admin/pass-purchases/{purchase.id}/withdraw"
    assert client.post(url).status_code == 401
    assert client.post(url, headers=superuser_token_headers).status_code == 200
    db.refresh(user)
    assert user.pass_code is None


# ── Round 3: non-pass payments, disputes, deleted users, price check ─────────


@pytest.mark.usefixtures("pass_prices")
def test_legacy_subscription_refund_is_acknowledged(
    client: TestClient, db: Session
) -> None:
    """A refund of an invoice (legacy subscription) is not a pass: ack it,
    from the metadata, or from the invoice when Stripe cannot be asked."""
    for metadata in ({}, PaymentError("stripe down")):
        evt = f"evt_leg_{uuid.uuid4().hex}"
        r = _send(
            client,
            WebhookEventType.CHARGE_REFUNDED.value,
            {"id": "ch_leg"},
            {
                "metadata": {},
                "payment_intent_id": f"pi_legacy_{uuid.uuid4().hex}",
                "fully_refunded": True,
                "invoice_id": "in_legacy",
            },
            event_id=evt,
            intent_metadata=metadata,
        )
        assert r.status_code == 200
        assert _event_recorded(db, evt)


@pytest.mark.usefixtures("pass_prices")
def test_unmatched_pass_payment_with_invoice_is_retried(
    client: TestClient, db: Session
) -> None:
    """The metadata wins over the invoice: a pass payment is retried."""
    evt = f"evt_pinv_{uuid.uuid4().hex}"
    r = _send(
        client,
        WebhookEventType.CHARGE_REFUNDED.value,
        {"id": "ch_pinv"},
        {
            "metadata": {},
            "payment_intent_id": f"pi_pinv_{uuid.uuid4().hex}",
            "fully_refunded": True,
            "invoice_id": "in_pass",
        },
        event_id=evt,
    )
    assert r.status_code == 503
    assert not _event_recorded(db, evt)


@pytest.mark.usefixtures("pass_prices")
def test_refund_of_non_pass_payment_is_acknowledged(
    client: TestClient, db: Session
) -> None:
    evt = f"evt_np_{uuid.uuid4().hex}"
    r = _send(
        client,
        WebhookEventType.CHARGE_REFUNDED.value,
        {"id": "ch_np"},
        {
            "metadata": {},
            "payment_intent_id": f"pi_other_{uuid.uuid4().hex}",
            "fully_refunded": True,
        },
        event_id=evt,
        intent_metadata={},
    )
    assert r.status_code == 200
    assert _event_recorded(db, evt)


@pytest.mark.usefixtures("pass_prices")
def test_unmatched_refund_lookup_error_is_retried(
    client: TestClient, db: Session
) -> None:
    evt = f"evt_lk_{uuid.uuid4().hex}"
    r = _send(
        client,
        WebhookEventType.CHARGE_REFUNDED.value,
        {"id": "ch_lk"},
        {
            "metadata": {},
            "payment_intent_id": f"pi_lk_{uuid.uuid4().hex}",
            "fully_refunded": True,
        },
        event_id=evt,
        intent_metadata=PaymentError("stripe down"),
    )
    assert r.status_code == 503
    assert not _event_recorded(db, evt)


@pytest.mark.usefixtures("pass_prices")
def test_unmatched_pass_refund_is_retried(client: TestClient, db: Session) -> None:
    evt = f"evt_pr_{uuid.uuid4().hex}"
    r = _send(
        client,
        WebhookEventType.CHARGE_REFUNDED.value,
        {"id": "ch_pr"},
        {
            "metadata": {},
            "payment_intent_id": f"pi_pr_{uuid.uuid4().hex}",
            "fully_refunded": True,
        },
        event_id=evt,
    )
    assert r.status_code == 503
    assert not _event_recorded(db, evt)


@pytest.mark.usefixtures("pass_prices")
def test_dispute_updated_needs_response_suspends(
    client: TestClient, db: Session
) -> None:
    user, _ = _user(db)
    _checkout_event(client, user, "cs_upd")
    updated = WebhookEventType.CHARGE_DISPUTE_UPDATED.value

    r = _dispute(client, user, "cs_upd", updated, "warning_under_review")
    assert r.status_code == 200
    db.refresh(user)
    assert user.pass_code == "buyer"

    r = _dispute(client, user, "cs_upd", updated, "needs_response")
    assert r.status_code == 200
    db.refresh(user)
    assert user.pass_code is None


@pytest.mark.usefixtures("pass_prices")
def test_dispute_updated_after_close_is_ignored(
    client: TestClient, db: Session
) -> None:
    """An out-of-order update must not suspend a pass whose dispute closed."""
    user, _ = _user(db)
    _checkout_event(client, user, "cs_late")
    updated = WebhookEventType.CHARGE_DISPUTE_UPDATED.value
    r = _dispute(
        client, user, "cs_late", updated, "needs_response", dispute_status_now="won"
    )
    assert r.status_code == 200
    db.refresh(user)
    assert user.pass_code == "buyer"


@pytest.mark.usefixtures("pass_prices")
def test_async_payment_failed_emails_the_buyer(
    client: TestClient, db: Session, confirmation_queue: MagicMock
) -> None:
    user, _ = _user(db)
    with patch("app.tasks.email_tasks.send_pass_payment_failed_task.delay") as failed:
        r = _checkout_event(
            client,
            user,
            "cs_bounce",
            payment_status="unpaid",
            event_type=WebhookEventType.CHECKOUT_ASYNC_PAYMENT_FAILED.value,
        )
    assert r.status_code == 200
    failed.assert_called_once_with(str(user.id))
    confirmation_queue.assert_not_called()
    db.refresh(user)
    assert user.pass_code is None


@pytest.mark.usefixtures("pass_prices")
def test_grant_for_deleted_user_is_recorded_and_flagged(
    client: TestClient,
    db: Session,
    confirmation_queue: MagicMock,
    superuser_token_headers: dict[str, str],
) -> None:
    user, _ = _user(db)
    session_id = f"cs_gone_{uuid.uuid4().hex[:8]}"
    db.delete(user)
    db.commit()

    assert _checkout_event(client, user, session_id).status_code == 200
    purchase = db.execute(
        select(PassPurchase).where(
            PassPurchase.stripe_checkout_session_id == f"{session_id}_{user.id.hex[:8]}"
        )
    ).scalar_one()
    assert purchase.user_id is None
    assert purchase.flagged_reason == "user_deleted"
    confirmation_queue.assert_not_called()

    flagged = client.get(
        f"{settings.API_V1_STR}/admin/pass-purchases/flagged",
        headers=superuser_token_headers,
    ).json()
    assert str(purchase.id) in {f["id"] for f in flagged}


@pytest.mark.usefixtures("pass_prices")
def test_order_date_comes_from_the_checkout_session(
    client: TestClient, db: Session
) -> None:
    user, _ = _user(db)
    created = NOW - timedelta(hours=6)
    _checkout_event(client, user, "cs_ordered", created=created)
    purchase = db.execute(
        select(PassPurchase).where(PassPurchase.user_id == user.id)
    ).scalar_one()
    ordered = _aware(purchase.ordered_at)
    assert ordered is not None
    assert abs(ordered - created) < timedelta(seconds=2)


def test_refunding_the_middle_of_three_stacked_purchases(db: Session) -> None:
    user, _ = _user(db)
    start = NOW - timedelta(days=30)
    for days in (30, 20, 10):
        _purchase(db, user, 12, NOW - timedelta(days=days))
    _recompute(db, user, NOW)
    assert _aware(user.pass_expires_at) == start + relativedelta(months=36)

    middle = (
        db.execute(
            select(PassPurchase)
            .where(PassPurchase.user_id == user.id)
            .order_by(PassPurchase.purchased_at)
        )
        .scalars()
        .all()[1]
    )
    middle.refunded_at = NOW
    db.add(middle)
    db.commit()
    _recompute(db, user, NOW)
    assert _aware(user.pass_expires_at) == start + relativedelta(months=24)


def test_admin_finds_purchases_by_email(
    client: TestClient, db: Session, superuser_token_headers: dict[str, str]
) -> None:
    user, _ = _user(db)
    _purchase(db, user, 12, NOW - timedelta(days=2))
    url = f"{settings.API_V1_STR}/admin/pass-purchases"
    assert client.get(url, headers=superuser_token_headers).status_code == 400
    assert client.get(url, params={"email": user.email}).status_code == 401
    rows = client.get(
        url, params={"email": user.email.upper()}, headers=superuser_token_headers
    ).json()
    assert len(rows) == 1 and rows[0]["user_id"] == str(user.id)


def _price_service(price: dict | Exception) -> MagicMock:
    service = MagicMock()
    if isinstance(price, Exception):
        service.get_price.side_effect = price
    else:
        service.get_price.return_value = price
    return service


GOOD_PRICE = {
    "unit_amount": 8900,
    "currency": "eur",
    "tax_behavior": "inclusive",
    "type": "one_time",
}


@pytest.mark.usefixtures("pass_prices", "real_price_check")
def test_price_mismatch_marks_the_pass_unavailable(
    client: TestClient, db: Session
) -> None:
    service = _price_service({**GOOD_PRICE, "unit_amount": 9900})
    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=service
    ):
        (p,) = client.get(f"{API}/passes").json()["data"]
    assert p["available"] is False

    _, creds = _user(db)
    service.create_pass_checkout_session = AsyncMock()
    r = _checkout(client, creds, _checkout_body(), service)
    assert r.status_code == 503
    service.create_pass_checkout_session.assert_not_called()


@pytest.mark.usefixtures("pass_prices", "real_price_check")
def test_matching_price_is_checked_once(client: TestClient) -> None:
    service = _price_service(GOOD_PRICE)
    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=service
    ):
        for _ in range(2):
            (p,) = client.get(f"{API}/passes").json()["data"]
            assert p["available"] is True
    service.get_price.assert_called_once_with("price_pass")


def test_price_problems_by_vat_mode(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.pass_price_check import price_problems

    exclusive = {**GOOD_PRICE, "tax_behavior": "exclusive"}
    monkeypatch.setattr(settings, "VAT_MODE", "inclusive")
    assert price_problems(GOOD_PRICE, 8900) == []
    assert price_problems(exclusive, 8900)
    assert price_problems({**GOOD_PRICE, "currency": "usd"}, 8900)
    monkeypatch.setattr(settings, "VAT_MODE", "kleinunternehmer")
    monkeypatch.setattr(settings, "STRIPE_AUTOMATIC_TAX", False)
    assert price_problems(exclusive, 8900) == []
    # Stripe would add VAT the page says is not charged: not on sale.
    monkeypatch.setattr(settings, "STRIPE_AUTOMATIC_TAX", True)
    assert any("STRIPE_AUTOMATIC_TAX" in p for p in price_problems(exclusive, 8900))


@pytest.mark.usefixtures("real_price_check")
def test_price_lookup_error_is_not_cached() -> None:
    from app.services.pass_price_check import pass_price_ok

    service = _price_service(PaymentError("down"))
    assert pass_price_ok(service, "price_x", 8900) is False
    service.get_price.side_effect = None
    service.get_price.return_value = GOOD_PRICE
    assert pass_price_ok(service, "price_x", 8900) is True


@pytest.mark.parametrize(
    ("mode", "text"),
    [("inclusive", "incl. VAT"), ("kleinunternehmer", "§19 UStG")],
)
def test_passes_report_the_vat_note(
    client: TestClient, monkeypatch: pytest.MonkeyPatch, mode: str, text: str
) -> None:
    monkeypatch.setattr(settings, "VAT_MODE", mode)
    (p,) = client.get(f"{API}/passes").json()["data"]
    assert text in p["vat_note"]


def test_vat_notes_match_the_frontend() -> None:
    """One wording for both sides: the frontend copy must match VAT_NOTES."""
    from pathlib import Path

    from app.core.passes import VAT_NOTES

    path = (
        Path(__file__).resolve().parents[4] / "frontend/src/common/constants/passes.ts"
    )
    if not path.exists():
        pytest.skip("frontend sources not available")
    source = path.read_text()
    for note in VAT_NOTES.values():
        assert f'"{note}"' in source, note


def test_terms_snapshot_matches_frontend() -> None:
    """The emailed terms are exactly the /terms page sections (body text)."""
    from app.legal.terms_snapshot import SNAPSHOT, TERMS_TSX, render_snapshot

    if not TERMS_TSX.exists():
        pytest.skip("frontend sources not available")
    expected = render_snapshot(TERMS_TSX.read_text(encoding="utf-8"))
    assert SNAPSHOT.read_text(encoding="utf-8") == expected, (
        "terms.tsx changed: run python scripts/sync_terms_snapshot.py"
    )


def test_terms_snapshot_rejects_unknown_expressions() -> None:
    """A new value on the terms page needs an email placeholder first."""
    from app.legal.terms_snapshot import jsx_to_email_html

    source = '<LegalSection title="1. X"><p>Price {secretPrice}</p></LegalSection>'
    with pytest.raises(ValueError, match="secretPrice"):
        jsx_to_email_html(source)
    ok = '<LegalSection title="1. X"><p>Only {offer}, {vatNote}</p></LegalSection>'
    assert "{{ offer }}, {{ vat_note }}" in jsx_to_email_html(ok)


def test_emailed_terms_use_the_configured_seller_and_vat(
    monkeypatch: pytest.MonkeyPatch, client: TestClient
) -> None:
    """Email and /terms (via /passes) read the same VAT and seller values."""
    from app.services.pass_confirmation import render_terms_html

    monkeypatch.setattr(settings, "VAT_MODE", "kleinunternehmer")
    monkeypatch.setattr(settings, "LEGAL_ENTITY_NAME", "Heim GmbH")
    monkeypatch.setattr(settings, "LEGAL_ENTITY_ADDRESS", "Weg 1, 10115 Berlin")
    terms = render_terms_html()
    assert "Heim GmbH, Weg 1, 10115 Berlin" in terms
    assert "no VAT is charged under §19 UStG" in terms
    assert "{{" not in terms

    body = client.get(f"{API}/passes").json()
    assert body["seller"]["name"] == "Heim GmbH"
    assert body["seller"]["address"] == "Weg 1, 10115 Berlin"
    assert body["data"][0]["vat_note"].startswith("no VAT is charged")
