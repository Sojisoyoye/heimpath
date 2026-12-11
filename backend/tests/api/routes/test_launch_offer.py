"""Launch offer: the pass at the launch price for the first buyers."""

import uuid
from collections.abc import Iterator
from datetime import datetime, timezone
from typing import Any, cast
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlmodel import Session

from app import crud
from app.core.config import settings
from app.core.passes import get_pass_for_price
from app.models import PassPurchase, User, UserCreate
from app.services import launch_offer_service
from app.services.pass_confirmation import build_confirmation_email
from app.services.payment_service import (
    CheckoutSessionResult,
    WebhookEvent,
    WebhookEventType,
)
from tests.utils.utils import random_email, random_lower_string

API = f"{settings.API_V1_STR}/subscriptions"
FRONTEND = "http://localhost:5173"


@pytest.fixture(autouse=True)
def prices(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    """Regular price set, no launch price unless a test sets one."""
    from app.services import pass_price_check

    pass_price_check.reset_cache()
    monkeypatch.setattr(settings, "FRONTEND_HOST", FRONTEND)
    monkeypatch.setattr(settings, "STRIPE_PASS_PRICE_ID", "price_pass")
    monkeypatch.setattr(settings, "STRIPE_LAUNCH_PRICE_ID", None)
    monkeypatch.setattr(settings, "PASS_PRICE_EUR", 89)
    monkeypatch.setattr(settings, "LAUNCH_OFFER_PRICE_EUR", 59)
    monkeypatch.setattr(settings, "LAUNCH_OFFER_LIMIT", 100)
    monkeypatch.setattr(settings, "PASS_DURATION_MONTHS", 12)
    monkeypatch.delenv("PASS_DURATION_MONTHS", raising=False)
    with (
        patch("app.api.routes.subscriptions.pass_price_ok", return_value=True),
        patch("app.tasks.email_tasks.send_pass_confirmation_task.delay"),
    ):
        yield


def _launch(monkeypatch: pytest.MonkeyPatch, db: Session, remaining: int) -> None:
    """Turn the offer on with ``remaining`` places left (the test DB is shared)."""
    monkeypatch.setattr(settings, "STRIPE_LAUNCH_PRICE_ID", "price_launch")
    sold = launch_offer_service.count_sold(db)
    monkeypatch.setattr(settings, "LAUNCH_OFFER_LIMIT", sold + remaining)


def _user(db: Session) -> tuple[User, dict[str, str]]:
    email, password = random_email(), random_lower_string()
    user = crud.create_user(
        session=db, user_create=UserCreate(email=email, password=password)
    )
    return user, {"username": email, "password": password}


def _catalog(client: TestClient) -> dict[str, Any]:
    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=MagicMock()
    ):
        (p,) = client.get(f"{API}/passes").json()["data"]
    return cast(dict[str, Any], p)


def _checkout_price_id(client: TestClient, db: Session) -> str:
    _, creds = _user(db)
    token = client.post(f"{settings.API_V1_STR}/login/access-token", data=creds)
    service = MagicMock()
    service.create_pass_checkout_session = AsyncMock(
        return_value=CheckoutSessionResult(session_id="cs_x", url="https://stripe/x")
    )
    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=service
    ):
        r = client.post(
            f"{API}/passes/checkout",
            headers={"Authorization": f"Bearer {token.json()['access_token']}"},
            json={
                "success_url": f"{FRONTEND}/settings?checkout=success",
                "cancel_url": f"{FRONTEND}/pricing",
                "immediate_start_consent": True,
            },
        )
    assert r.status_code == 200, r.text
    return str(service.create_pass_checkout_session.call_args.kwargs["price_id"])


def _ledger_row(db: Session, amount_cents: int, refunded: bool = False) -> PassPurchase:
    now = datetime.now(timezone.utc)
    row = PassPurchase(
        id=uuid.uuid4(),
        user_id=None,
        pass_code="buyer",
        duration_months=12,
        amount_cents=amount_cents,
        currency="eur",
        stripe_checkout_session_id=f"cs_launch_{uuid.uuid4().hex}",
        purchased_at=now,
        refunded_at=now if refunded else None,
    )
    db.add(row)
    db.commit()
    return row


# ── Offer state ──────────────────────────────────────────────────────────────


def test_no_offer_without_launch_price(client: TestClient, db: Session) -> None:
    """Unset STRIPE_LAUNCH_PRICE_ID: exactly the regular pass."""
    p = _catalog(client)
    assert p["price_eur_cents"] == 8900
    assert p["launch_offer"] is None
    assert p["available"] is True
    assert _checkout_price_id(client, db) == "price_pass"


def test_offer_active_sells_at_launch_price(
    client: TestClient, db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    _launch(monkeypatch, db, remaining=7)
    p = _catalog(client)
    assert p["price_eur_cents"] == 5900
    assert p["available"] is True
    assert p["launch_offer"] == {
        "active": True,
        "price_eur_cents": 5900,
        "regular_price_eur_cents": 8900,
        "limit": settings.LAUNCH_OFFER_LIMIT,
        "remaining": 7,
    }
    assert _checkout_price_id(client, db) == "price_launch"


def test_sold_out_offer_returns_to_regular_price(
    client: TestClient, db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    _launch(monkeypatch, db, remaining=1)
    assert _catalog(client)["launch_offer"]["active"] is True
    _ledger_row(db, 5900)  # the last place is sold
    p = _catalog(client)
    assert p["price_eur_cents"] == 8900
    assert p["launch_offer"]["active"] is False
    assert p["launch_offer"]["remaining"] == 0
    assert _checkout_price_id(client, db) == "price_pass"


def test_launch_price_mismatch_falls_back_to_regular(
    client: TestClient, db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A wrong Stripe launch price is never sold; the regular one is."""
    _launch(monkeypatch, db, remaining=10)
    checked: list[tuple[str, int]] = []

    def price_ok(_service: object, price_id: str, cents: int) -> bool:
        checked.append((price_id, cents))
        return price_id != "price_launch"

    with patch("app.api.routes.subscriptions.pass_price_ok", side_effect=price_ok):
        p = _catalog(client)
        assert p["price_eur_cents"] == 8900
        assert p["available"] is True
        assert p["launch_offer"]["active"] is False
        assert _checkout_price_id(client, db) == "price_pass"
    assert ("price_launch", 5900) in checked
    assert ("price_pass", 8900) in checked


def test_count_only_paid_unrefunded_launch_purchases(db: Session) -> None:
    before = launch_offer_service.count_sold(db)
    _ledger_row(db, 5900)
    _ledger_row(db, 5900, refunded=True)  # refunded in full: place freed
    _ledger_row(db, 8900)  # regular price
    _ledger_row(db, 0)  # redeem-code pass
    assert launch_offer_service.count_sold(db) == before + 1


def test_zero_limit_means_no_offer(
    db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(settings, "STRIPE_LAUNCH_PRICE_ID", "price_launch")
    monkeypatch.setattr(settings, "LAUNCH_OFFER_LIMIT", 0)
    status_ = launch_offer_service.get_status(db)
    assert not status_.configured
    assert not status_.open


# ── Webhook ──────────────────────────────────────────────────────────────────


def test_launch_price_is_the_same_pass(monkeypatch: pytest.MonkeyPatch) -> None:
    assert get_pass_for_price("price_launch") is None
    monkeypatch.setattr(settings, "STRIPE_LAUNCH_PRICE_ID", "price_launch")
    found = get_pass_for_price("price_launch")
    assert found is not None
    assert found.code.value == "buyer"
    assert get_pass_for_price("price_pass") is found
    assert get_pass_for_price("price_other") is None


def _send_launch_checkout(client: TestClient, user: User, session_id: str) -> Any:
    raw = MagicMock()
    obj = {"id": session_id, "customer": f"cus_{session_id}"}
    stamp = int(datetime.now(timezone.utc).timestamp())
    raw.__getitem__ = MagicMock(
        side_effect=lambda k: {
            "id": f"evt_{session_id}",
            "data": {"object": obj},
            "created": stamp,
        }[k]
    )
    parsed = WebhookEvent(
        event_type=WebhookEventType.CHECKOUT_COMPLETED.value,
        customer_id=obj["customer"],
        subscription_id=None,
        price_id=None,
        status=None,
        metadata={
            "user_id": str(user.id),
            "pass_code": "buyer",
            "duration_months": "12",
        },
        mode="payment",
        payment_status="paid",
        payment_intent_id=f"pi_{session_id}",
        amount_total=5900,
        currency="eur",
    )
    service = MagicMock()
    service.verify_webhook_signature.return_value = raw
    service.parse_webhook_event.return_value = parsed
    service.get_checkout_price_id.return_value = "price_launch"
    with patch(
        "app.api.routes.subscriptions.get_payment_service", return_value=service
    ):
        return client.post(
            f"{API}/webhook", content=b"{}", headers={"Stripe-Signature": "sig"}
        )


def test_webhook_records_launch_price_and_emails_it(
    client: TestClient, db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    _launch(monkeypatch, db, remaining=5)
    user, _ = _user(db)
    session_id = f"cs_launch_{uuid.uuid4().hex[:12]}"
    assert _send_launch_checkout(client, user, session_id).status_code == 200
    db.expire_all()
    purchase = db.execute(
        select(PassPurchase).where(
            PassPurchase.stripe_checkout_session_id == session_id
        )
    ).scalar_one()
    assert purchase.amount_cents == 5900
    assert db.get(User, user.id).pass_code == "buyer"  # type: ignore[union-attr]
    # One place fewer.
    assert launch_offer_service.get_status(db).remaining == 4

    email = build_confirmation_email(db, purchase, "en")
    assert "€59" in email.html_content
    assert "€59 for 12 months" in email.html_content  # the emailed terms
    assert "€89" not in email.html_content
    assert "59 €" in build_confirmation_email(db, purchase, "de").html_content
