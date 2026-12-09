"""§312f(3) order confirmation email for the HeimPath Pass (task #312)."""

import logging
import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

import pytest
from dateutil.relativedelta import relativedelta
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


def _user(db: Session):
    return crud.create_user(
        session=db,
        user_create=UserCreate(email=random_email(), password=random_lower_string()),
    )


def _purchase(
    db: Session,
    months: int | None = 12,
    consent=CONSENT,
    user=None,
    purchased_at: datetime = PURCHASED,
    ordered_at: datetime | None = None,
    features: list[str] | None = None,
) -> PassPurchase:
    user = user or _user(db)
    purchase = PassPurchase(
        id=uuid.uuid4(),
        user_id=user.id,
        pass_code="buyer",
        duration_months=months,
        amount_cents=8900,
        currency="eur",
        stripe_checkout_session_id=f"cs_{uuid.uuid4().hex}",
        purchased_at=purchased_at,
        ordered_at=ordered_at,
        features=features,
        immediate_start_consent_at=consent,
    )
    db.add(purchase)
    db.commit()
    db.refresh(purchase)
    return purchase


def test_contents_are_inline_and_complete(db: Session) -> None:
    email = pass_confirmation.build_confirmation_email(db, _purchase(db))
    html = email.html_content
    assert "HeimPath Pass" in email.subject
    assert "10 December 2026" in html  # order date in Europe/Berlin
    assert "10 December 2027" in html  # end date, 12 calendar months later
    assert "€89" in html and "incl. VAT" in html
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
        db, _purchase(db, months=None, consent=None)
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


# ── Round 3: contract content, real dates, terms, sweep ─────────────────────


def test_lists_features_bought_and_inlines_the_terms(db: Session) -> None:
    bought = ["Feature as sold at the time", "12 months of access"]
    html = pass_confirmation.build_confirmation_email(
        db, _purchase(db, features=bought)
    ).html_content
    assert "What your pass includes" in html
    assert "Feature as sold at the time" in html
    # The full terms, inline, with placeholders filled.
    assert "Terms of service (as of your order)" in html
    for heading in ("1. Scope of Services", "5. The HeimPath Pass and Payments"):
        assert heading in html
    assert "12. Contact" in html
    assert "{{" not in html
    assert "€89 for 12 months, incl. VAT" in html


def test_order_date_is_the_checkout_and_end_date_is_stacked(db: Session) -> None:
    user = _user(db)
    first = _purchase(db, user=user, purchased_at=PURCHASED)
    # Bought again two months in: starts when the first pass ends.
    second = _purchase(
        db,
        user=user,
        purchased_at=PURCHASED + timedelta(days=60),
        ordered_at=PURCHASED + timedelta(days=59),
    )
    html = pass_confirmation.build_confirmation_email(db, second).html_content
    assert "7 February 2027" in html  # order date: checkout created (Berlin)
    # The withdrawal period runs from contract conclusion: the payment.
    assert (
        "concluded, which is the day your payment was completed (08 February 2027)"
        in html
    )
    assert "10 December 2027" in html  # access starts when the first ends
    assert "10 December 2028" in html  # and runs 12 months from there
    assert first.id != second.id


def test_purchase_without_window_falls_back_to_own_term(db: Session) -> None:
    from app.services import pass_service

    user = _user(db)
    _purchase(db, user=user, months=None)  # lifetime
    extra = _purchase(db, user=user, purchased_at=PURCHASED + timedelta(days=1))
    starts, ends = pass_service.purchase_window(db, extra)
    assert starts == PURCHASED + timedelta(days=1)
    assert ends == starts + relativedelta(months=12)


def test_payment_failed_email(db: Session) -> None:
    user = _user(db)
    with patch.object(pass_confirmation, "send_email") as send:
        assert pass_confirmation.send_pass_payment_failed(db, user.id) is True
    kwargs = send.call_args.kwargs
    assert kwargs["email_to"] == user.email
    assert "did not go through" in kwargs["subject"]
    assert "/settings?tab=plan" in kwargs["html_content"]
    assert pass_confirmation.send_pass_payment_failed(db, uuid.uuid4()) is False


def test_sweep_requeues_unsent_and_gives_up_with_an_error(
    db: Session, caplog: pytest.LogCaptureFixture
) -> None:
    from app.services import pass_service

    now = datetime.now(timezone.utc)
    stale = _purchase(db, purchased_at=now - timedelta(minutes=20))
    fresh = _purchase(db, purchased_at=now - timedelta(minutes=5))
    sent = _purchase(db, purchased_at=now - timedelta(minutes=20))
    sent.confirmation_sent_at = now
    refunded = _purchase(db, purchased_at=now - timedelta(minutes=20))
    refunded.refunded_at = now
    db.add_all([sent, refunded])
    db.commit()

    retry, given_up = pass_service.due_confirmations(db, now)
    assert stale.id in retry
    assert {fresh.id, sent.id, refunded.id}.isdisjoint(retry)
    assert stale.id not in given_up

    for _ in range(pass_service.CONFIRMATION_MAX_SWEEPS - 1):
        retry, _ = pass_service.due_confirmations(db, now)
        assert stale.id in retry
    with caplog.at_level(logging.ERROR):
        retry, given_up = pass_service.due_confirmations(db, now)
    assert stale.id not in retry
    assert stale.id in given_up
    assert "still not sent" in caplog.text
    # After giving up it is left alone.
    retry, given_up = pass_service.due_confirmations(db, now)
    assert stale.id not in retry and stale.id not in given_up


def test_hourly_job_queues_the_sweep(db: Session) -> None:
    from app.tasks import scheduled_tasks

    now = datetime.now(timezone.utc)
    stale = _purchase(db, purchased_at=now - timedelta(minutes=30))
    with patch("app.tasks.email_tasks.send_pass_confirmation_task.delay") as delay:
        result = scheduled_tasks.process_pass_expiries_task.run()
    assert result["confirmations_requeued"] >= 1
    assert str(stale.id) in [c.args[0] for c in delay.call_args_list]


def test_sweep_runs_when_expiry_processing_fails(db: Session) -> None:
    from app.tasks import scheduled_tasks

    now = datetime.now(timezone.utc)
    stale = _purchase(db, purchased_at=now - timedelta(minutes=30))
    with (
        patch.object(
            scheduled_tasks,
            "process_pass_expiries",
            side_effect=RuntimeError("db hiccup"),
        ),
        patch.object(scheduled_tasks, "record_job_run") as heartbeat,
        patch("app.tasks.email_tasks.send_pass_confirmation_task.delay") as delay,
    ):
        result = scheduled_tasks.process_pass_expiries_task.run()
    assert result["expired"] == 0
    assert str(stale.id) in [c.args[0] for c in delay.call_args_list]
    heartbeat.assert_not_called()  # still shows up as stale
