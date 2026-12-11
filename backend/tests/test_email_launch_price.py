"""Emails that quote the pass price show what checkout charges now.

While the launch offer is open the drip pitch and the pass expiry button show
the launch price; the pitch adds the launch line. Sold out, unset, or with a
failing Stripe check they show the regular price, exactly as before.
"""

import re
import uuid
from collections.abc import Iterator
from datetime import datetime, timedelta, timezone
from typing import Any
from unittest.mock import MagicMock, patch

import pytest
from sqlmodel import Session

from app import crud
from app.core.config import settings
from app.email_i18n import NBSP
from app.models import DripEnrollment, Lead, PassPurchase, UserCreate
from app.models.notification import NotificationType
from app.services import launch_offer_service, lead_service, notification_service
from app.services import lead_drip_service as drip
from app.services.notification_i18n import date_value, notification_copy
from tests.utils.utils import random_email, random_lower_string

PASS_STEP = 4
LAUNCH_EN = "Launch price for the first {limit} buyers, then €89."
LAUNCH_DE = f"Einführungspreis für die ersten {{limit}} Käufer, danach 89{NBSP}€."


@pytest.fixture(autouse=True)
def prices(monkeypatch: pytest.MonkeyPatch) -> Iterator[MagicMock]:
    """Regular price set, no launch price unless a test sets one. The Stripe
    check passes unless a test says otherwise."""
    from app.services import pass_price_check

    pass_price_check.reset_cache()
    monkeypatch.setattr(settings, "STRIPE_PASS_PRICE_ID", "price_pass")
    monkeypatch.setattr(settings, "STRIPE_LAUNCH_PRICE_ID", None)
    monkeypatch.setattr(settings, "PASS_PRICE_EUR", 89)
    monkeypatch.setattr(settings, "LAUNCH_OFFER_PRICE_EUR", 59)
    monkeypatch.setattr(settings, "LAUNCH_OFFER_LIMIT", 100)
    monkeypatch.setattr(settings, "PASS_DURATION_MONTHS", 12)
    monkeypatch.delenv("PASS_DURATION_MONTHS", raising=False)
    with (
        patch(
            "app.services.pass_pricing.get_payment_service", return_value=MagicMock()
        ),
        patch("app.services.pass_pricing.pass_price_ok", return_value=True) as ok,
    ):
        yield ok


def _launch(monkeypatch: pytest.MonkeyPatch, db: Session, remaining: int) -> int:
    """Turn the offer on with ``remaining`` places left; returns the limit."""
    monkeypatch.setattr(settings, "STRIPE_LAUNCH_PRICE_ID", "price_launch")
    limit = launch_offer_service.count_sold(db) + remaining
    monkeypatch.setattr(settings, "LAUNCH_OFFER_LIMIT", limit)
    return limit


def _sell_launch_pass(db: Session) -> None:
    db.add(
        PassPurchase(
            id=uuid.uuid4(),
            user_id=None,
            pass_code="buyer",
            duration_months=12,
            amount_cents=5900,
            currency="eur",
            stripe_checkout_session_id=f"cs_email_{uuid.uuid4().hex}",
            purchased_at=datetime.now(timezone.utc),
        )
    )
    db.commit()


def _pitch(db: Session, language: str) -> str:
    return drip.build_email(uuid.uuid4(), PASS_STEP, language, db)[0].html_content


def _no_offer(
    state: str, db: Session, monkeypatch: pytest.MonkeyPatch, ok: MagicMock
) -> None:
    """Put the offer in a state where checkout sells at the regular price."""
    if state == "sold_out":
        _launch(monkeypatch, db, remaining=1)
        _sell_launch_pass(db)
    elif state == "stripe_check_fails":
        _launch(monkeypatch, db, remaining=10)
        ok.side_effect = lambda _s, price_id, _c: price_id != "price_launch"
    elif state == "no_payment_service":
        _launch(monkeypatch, db, remaining=10)
        monkeypatch.setattr(
            "app.services.pass_pricing.get_payment_service", lambda: None
        )
    elif state == "error":
        _launch(monkeypatch, db, remaining=10)
        ok.side_effect = RuntimeError("stripe down")
    else:
        assert state == "unset"


NO_OFFER_STATES = [
    "unset",
    "sold_out",
    "stripe_check_fails",
    "no_payment_service",
    "error",
]


# ---------------------------------------------------------------------------
# Drip: the pass pitch
# ---------------------------------------------------------------------------


def test_pitch_sent_while_offer_open_shows_launch_price(
    db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Through send_due, the session the worker holds decides the price."""
    limit = _launch(monkeypatch, db, remaining=7)
    now = datetime.now(timezone.utc)
    lead = Lead(
        id=uuid.uuid4(),
        email=random_email(),
        source="test",
        language="en",
        consent_text=lead_service.CONSENT_TEXT,
        consent_at=now,
        confirmed_at=now,
    )
    db.add(lead)
    db.commit()
    db.add(
        DripEnrollment(
            id=uuid.uuid4(),
            lead_id=lead.id,
            sequence=drip.SEQUENCE,
            step=PASS_STEP,
            next_send_at=now - timedelta(minutes=1),
        )
    )
    db.commit()
    sent: list[tuple[str, str]] = []

    def fake_send(email_to: str, data: Any, _one_click: str) -> bool:
        sent.append((email_to, data.html_content))
        return True

    with patch.object(drip, "_send", side_effect=fake_send):
        drip.send_due(db, now=now)

    [html] = [body for to, body in sent if to == lead.email]
    assert "one-time payment of €59 (" in html
    assert LAUNCH_EN.format(limit=limit) in html
    assert "€89." in html  # only as the price after the offer


@pytest.mark.parametrize(
    ("language", "price", "line"),
    [
        ("en", "one-time payment of €59 (", LAUNCH_EN),
        ("de", f"Der Pass kostet einmalig 59{NBSP}€ (", LAUNCH_DE),
    ],
)
def test_pitch_while_offer_open(
    db: Session,
    monkeypatch: pytest.MonkeyPatch,
    language: str,
    price: str,
    line: str,
) -> None:
    limit = _launch(monkeypatch, db, remaining=3)
    html = _pitch(db, language)
    assert price in html
    # Its own paragraph, right after the price.
    paragraphs = re.findall(r'color:#000000;">([^<]*)</div>', html)
    at = next(i for i, p in enumerate(paragraphs) if price in p)
    assert paragraphs[at + 1] == line.format(limit=limit)
    assert "remaining" not in html
    assert "verfügbar" not in html


@pytest.mark.parametrize("state", NO_OFFER_STATES)
@pytest.mark.parametrize("language", ["en", "de"])
def test_pitch_without_open_offer_is_unchanged(
    db: Session,
    monkeypatch: pytest.MonkeyPatch,
    prices: MagicMock,
    state: str,
    language: str,
) -> None:
    before = _pitch(db, language)  # offer unset
    _no_offer(state, db, monkeypatch, prices)
    html = _pitch(db, language)
    assert ("€89 (" if language == "en" else f"89{NBSP}€ (") in html
    assert ("€59" if language == "en" else f"59{NBSP}€") not in html
    assert "Launch price" not in html
    assert "Einführungspreis" not in html
    # Byte for byte as without the offer (tokens differ per call).
    assert _strip_tokens(html) == _strip_tokens(before)


def test_pitch_without_session_shows_regular_price(
    db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    _launch(monkeypatch, db, remaining=3)
    html = drip.build_email(uuid.uuid4(), PASS_STEP, "en")[0].html_content
    assert "one-time payment of €89 (" in html
    assert "Launch price" not in html


def _strip_tokens(html: str) -> str:
    return re.sub(r"token=[^\"&<\s]+", "token=X", html)


# ---------------------------------------------------------------------------
# Pass expiry reminder: the button
# ---------------------------------------------------------------------------


def _expiry_email(db: Session, language: str) -> str:
    """The reminder through create_notification, as pass_service sends it."""
    user = crud.create_user(
        session=db,
        user_create=UserCreate(email=random_email(), password=random_lower_string()),
    )
    user.preferred_language = language
    db.add(user)
    db.commit()
    with (
        patch.object(settings, "SMTP_HOST", "smtp.test"),
        patch.object(settings, "EMAILS_FROM_EMAIL", "noreply@heimpath.test"),
        patch.object(settings, "NOTIFICATION_EMAILS_ENABLED", True),
        patch("app.utils.send_email") as send,
    ):
        notification_service.create_notification(
            db,
            user_id=user.id,
            type=NotificationType.SUBSCRIPTION_EXPIRING,
            action_url="/settings?tab=plan",
            **notification_copy(
                "pass_expiring", ends_on=date_value(datetime(2027, 1, 5).date())
            ),
        )
    send.assert_called_once()
    return str(send.call_args.kwargs["html_content"])


@pytest.mark.parametrize(
    ("language", "label"),
    [("en", "Extend 12 months – €59"), ("de", f"12 Monate verlängern – 59{NBSP}€")],
)
def test_expiry_button_while_offer_open(
    db: Session, monkeypatch: pytest.MonkeyPatch, language: str, label: str
) -> None:
    _launch(monkeypatch, db, remaining=3)
    html = _expiry_email(db, language)
    assert label in html
    assert (
        notification_service.action_label(
            NotificationType.SUBSCRIPTION_EXPIRING, "/settings?tab=plan", language, db
        )
        == label
    )


@pytest.mark.parametrize("state", NO_OFFER_STATES)
@pytest.mark.parametrize(
    ("language", "label"),
    [("en", "Extend 12 months – €89"), ("de", f"12 Monate verlängern – 89{NBSP}€")],
)
def test_expiry_button_without_open_offer(
    db: Session,
    monkeypatch: pytest.MonkeyPatch,
    prices: MagicMock,
    state: str,
    language: str,
    label: str,
) -> None:
    _no_offer(state, db, monkeypatch, prices)
    html = _expiry_email(db, language)
    assert label in html
    assert "€59" not in html
    assert f"59{NBSP}€" not in html
    assert "Launch price" not in html
    assert "Einführungspreis" not in html


def test_expiry_button_without_session_shows_regular_price(
    db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    _launch(monkeypatch, db, remaining=3)
    assert (
        notification_service.action_label(
            NotificationType.SUBSCRIPTION_EXPIRING, "/settings?tab=plan"
        )
        == "Extend 12 months – €89"
    )
