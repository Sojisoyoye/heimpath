"""§312f(3) order confirmation email for the HeimPath Pass (task #312)."""

import uuid
from datetime import datetime, timezone
from unittest.mock import patch

import pytest
from sqlmodel import Session

from app import crud
from app.core.passes import IMMEDIATE_START_CONSENT_TEXT
from app.models import PassPurchase, UserCreate
from app.services import pass_confirmation
from app.tasks.email_tasks import send_pass_confirmation_task
from tests.utils.utils import random_email, random_lower_string

PURCHASED = datetime(2026, 12, 9, 23, 30, tzinfo=timezone.utc)  # 10 Dec in Berlin
CONSENT = datetime(2026, 12, 9, 23, 28, tzinfo=timezone.utc)


@pytest.fixture(autouse=True)
def emails_on(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(pass_confirmation, "_emails_enabled", lambda: True)


def _purchase(db: Session, months: int | None = 12, consent=CONSENT) -> PassPurchase:
    user = crud.create_user(
        session=db,
        user_create=UserCreate(email=random_email(), password=random_lower_string()),
    )
    purchase = PassPurchase(
        id=uuid.uuid4(),
        user_id=user.id,
        pass_code="buyer",
        duration_months=months,
        amount_cents=8900,
        currency="eur",
        stripe_checkout_session_id=f"cs_{uuid.uuid4().hex}",
        purchased_at=PURCHASED,
        immediate_start_consent_at=consent,
    )
    db.add(purchase)
    db.commit()
    db.refresh(purchase)
    return purchase


def test_contents_are_inline_and_complete(db: Session) -> None:
    email = pass_confirmation.build_confirmation_email(_purchase(db))
    html = email.html_content
    assert "HeimPath Pass" in email.subject
    assert "10 December 2026" in html  # order date in Europe/Berlin
    assert "10 December 2027" in html  # end date, 12 calendar months later
    assert "€89" in html and "incl. VAT where applicable" in html
    assert "12 months" in html
    assert IMMEDIATE_START_CONSENT_TEXT.replace("'", "&#39;") in html
    assert "10 December 2026, 00:28 CET" in html  # consent timestamp, Berlin
    assert "Right of withdrawal" in html
    assert "within 14 days" in html
    assert "in proportion to what has been provided" in html
    assert "Model withdrawal form" in html
    assert "hereby give notice that I/we (*) withdraw" in html


def test_lifetime_and_missing_consent_wording(db: Session) -> None:
    html = pass_confirmation.build_confirmation_email(
        _purchase(db, months=None, consent=None)
    ).html_content
    assert "Lifetime access" in html
    assert "no record of this confirmation" in html


def test_sent_once_and_idempotent(db: Session) -> None:
    purchase = _purchase(db)
    with patch.object(pass_confirmation, "send_email") as send:
        assert pass_confirmation.send_pass_confirmation(db, purchase.id) is True
        assert pass_confirmation.send_pass_confirmation(db, purchase.id) is False
        assert send_pass_confirmation_task.run(str(purchase.id)) is False
    send.assert_called_once()
    db.refresh(purchase)
    assert purchase.confirmation_sent_at is not None


def test_failed_send_releases_the_claim(db: Session) -> None:
    purchase = _purchase(db)
    with patch.object(pass_confirmation, "send_email", side_effect=OSError("smtp")):
        with pytest.raises(OSError):
            pass_confirmation.send_pass_confirmation(db, purchase.id)
    db.refresh(purchase)
    assert purchase.confirmation_sent_at is None
    with patch.object(pass_confirmation, "send_email") as send:
        assert pass_confirmation.send_pass_confirmation(db, purchase.id) is True
    send.assert_called_once()


def test_task_ignores_bad_ids() -> None:
    assert send_pass_confirmation_task.run("not-a-uuid") is False
