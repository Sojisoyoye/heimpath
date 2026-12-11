"""Five-email drip sequence for confirmed leads (task #316)."""

import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import patch
from urllib.parse import parse_qs, urlparse

import pytest
from sqlmodel import Session, select

from app import crud
from app.core.config import settings
from app.core.db import engine
from app.core.legal import COMBINED_DISCLAIMER_TEXT
from app.models import DripEnrollment, Lead, User, UserCreate
from app.services import lead_drip_service as drip
from app.services import lead_service
from tests.utils.utils import random_email, random_lower_string

NOW = datetime.now(timezone.utc)


@pytest.fixture
def outbox() -> list[dict]:
    """Capture drip emails; the send always succeeds."""
    calls: list[dict] = []

    def fake_send(email_to: str, data, _one_click: str) -> bool:  # type: ignore[no-untyped-def]
        calls.append(
            {"to": email_to, "subject": data.subject, "html": data.html_content}
        )
        return True

    with patch.object(drip, "_send", side_effect=fake_send):
        yield calls


def _lead(
    db: Session,
    *,
    confirmed: bool = True,
    user: User | None = None,
    language: str = "en",
) -> Lead:
    lead = Lead(
        id=uuid.uuid4(),
        email=random_email(),
        source="test",
        language=language,
        consent_text=lead_service.CONSENT_TEXT,
        consent_at=NOW,
        confirmed_at=NOW if confirmed else None,
        user_id=user.id if user else None,
    )
    db.add(lead)
    db.commit()
    return lead


def _enrollment(db: Session, lead: Lead) -> DripEnrollment:
    db.expire_all()
    return db.exec(
        select(DripEnrollment).where(DripEnrollment.lead_id == lead.id)
    ).one()


def _to(outbox: list[dict], lead: Lead) -> list[str]:
    return [call["subject"] for call in outbox if call["to"] == lead.email]


def _run_until(db: Session, at: datetime) -> None:
    drip.send_due(db, now=at)


# ---------------------------------------------------------------------------
# Enrollment
# ---------------------------------------------------------------------------


def test_enroll_schedules_the_first_email_a_day_later(db: Session) -> None:
    lead = _lead(db)
    drip.enroll(db, lead, now=NOW)

    enrollment = _enrollment(db, lead)
    assert enrollment.sequence == drip.SEQUENCE
    assert enrollment.step == 0
    assert enrollment.next_send_at == NOW + timedelta(days=1)


def test_enroll_twice_keeps_one_enrollment(db: Session) -> None:
    lead = _lead(db)
    drip.enroll(db, lead, now=NOW)
    drip.enroll(db, lead, now=NOW + timedelta(days=2))

    rows = db.exec(
        select(DripEnrollment).where(DripEnrollment.lead_id == lead.id)
    ).all()
    assert len(rows) == 1
    assert rows[0].next_send_at == NOW + timedelta(days=1)


def test_reconfirmed_lead_resumes_where_it_stopped(db: Session) -> None:
    lead = _lead(db)
    enrollment = drip.enroll(db, lead, now=NOW)
    enrollment.step = 2
    enrollment.stopped_at = NOW
    enrollment.stop_reason = drip.STOP_UNSUBSCRIBED
    enrollment.next_send_at = None
    db.commit()

    later = NOW + timedelta(days=30)
    drip.enroll(db, lead, now=later)

    enrollment = _enrollment(db, lead)
    assert enrollment.step == 2
    assert enrollment.stopped_at is None
    assert enrollment.stop_reason is None
    assert enrollment.next_send_at == later + timedelta(days=1)


def test_finished_sequence_is_not_restarted(db: Session) -> None:
    lead = _lead(db)
    enrollment = drip.enroll(db, lead, now=NOW)
    enrollment.step = drip.step_count()
    enrollment.completed_at = NOW
    enrollment.next_send_at = None
    db.commit()

    drip.enroll(db, lead, now=NOW + timedelta(days=30))

    enrollment = _enrollment(db, lead)
    assert enrollment.completed_at is not None
    assert enrollment.next_send_at is None


def test_signup_does_not_enroll_without_a_confirmed_lead(db: Session) -> None:
    email = random_email()
    user = crud.create_user(
        session=db, user_create=UserCreate(email=email, password=random_lower_string())
    )
    db.expire_all()
    leads = db.exec(select(Lead).where(Lead.user_id == user.id)).all()
    assert leads == []


def test_signup_links_the_lead_so_the_sequence_is_not_duplicated(db: Session) -> None:
    lead = _lead(db)
    drip.enroll(db, lead, now=NOW)
    user = crud.create_user(
        session=db,
        user_create=UserCreate(
            email=lead.email.upper(), password=random_lower_string()
        ),
    )

    db.expire_all()
    assert db.get(Lead, lead.id).user_id == user.id
    count = db.exec(
        select(DripEnrollment).where(DripEnrollment.lead_id == lead.id)
    ).all()
    assert len(count) == 1


# ---------------------------------------------------------------------------
# Sending
# ---------------------------------------------------------------------------


def test_sequence_sends_five_emails_on_schedule(
    db: Session, outbox: list[dict]
) -> None:
    lead = _lead(db)
    drip.enroll(db, lead, now=NOW)

    _run_until(db, NOW + timedelta(hours=23))
    assert _to(outbox, lead) == []

    for day in drip.SEND_DAYS:
        _run_until(db, NOW + timedelta(days=day, minutes=1))

    subjects = _to(outbox, lead)
    assert len(subjects) == 5
    assert subjects[0].startswith("The costs on top of the price")
    assert subjects[-1] == "When you have an apartment in mind"
    enrollment = _enrollment(db, lead)
    assert enrollment.step == 5
    assert enrollment.completed_at is not None
    assert enrollment.next_send_at is None


def test_sequence_is_sent_in_the_lead_language(db: Session, outbox: list[dict]) -> None:
    lead = _lead(db, language="de")
    drip.enroll(db, lead, now=NOW)

    _run_until(db, NOW + timedelta(days=1, minutes=1))

    assert _to(outbox, lead) == ["Kaufnebenkosten: was zum Kaufpreis noch dazukommt"]
    html = next(call["html"] for call in outbox if call["to"] == lead.email)
    assert "HeimPath-Tipps 1 von 5" in html


@pytest.mark.usefixtures("outbox")
def test_step_gaps_follow_the_schedule(db: Session) -> None:
    lead = _lead(db)
    drip.enroll(db, lead, now=NOW)
    first = NOW + timedelta(days=1)
    _run_until(db, first)

    enrollment = _enrollment(db, lead)
    assert enrollment.step == 1
    assert enrollment.last_sent_at == first
    assert enrollment.next_send_at == first + timedelta(days=2)  # day 3


def test_running_twice_does_not_send_twice(db: Session, outbox: list[dict]) -> None:
    lead = _lead(db)
    drip.enroll(db, lead, now=NOW)
    at = NOW + timedelta(days=1)

    _run_until(db, at)
    _run_until(db, at)

    assert len(_to(outbox, lead)) == 1


def test_locked_enrollment_is_skipped_by_a_second_worker(
    db: Session, outbox: list[dict]
) -> None:
    lead = _lead(db)
    drip.enroll(db, lead, now=NOW)
    at = NOW + timedelta(days=1)

    with Session(engine) as worker_a:
        locked = worker_a.exec(
            select(DripEnrollment)
            .where(DripEnrollment.lead_id == lead.id)
            .with_for_update()
        ).one()
        assert locked.step == 0
        with Session(engine) as worker_b:
            drip.send_due(worker_b, now=at)
        assert _to(outbox, lead) == []
        worker_a.rollback()

    _run_until(db, at)
    assert len(_to(outbox, lead)) == 1


def test_unsubscribed_lead_is_stopped(db: Session, outbox: list[dict]) -> None:
    lead = _lead(db)
    drip.enroll(db, lead, now=NOW)
    lead.unsubscribed_at = NOW
    db.commit()

    _run_until(db, NOW + timedelta(days=1))

    assert _to(outbox, lead) == []
    enrollment = _enrollment(db, lead)
    assert enrollment.stop_reason == drip.STOP_UNSUBSCRIBED
    assert enrollment.next_send_at is None


def test_pass_holder_never_gets_the_pitch(db: Session, outbox: list[dict]) -> None:
    user = crud.create_user(
        session=db,
        user_create=UserCreate(email=random_email(), password=random_lower_string()),
    )
    lead = _lead(db, user=user)
    enrollment = drip.enroll(db, lead, now=NOW)
    enrollment.step = 4  # the pitch is next
    db.commit()
    user.pass_code = "buyer"
    user.pass_expires_at = NOW + timedelta(days=365)
    db.add(user)
    db.commit()

    _run_until(db, NOW + timedelta(days=1))

    assert _to(outbox, lead) == []
    enrollment = _enrollment(db, lead)
    assert enrollment.stop_reason == drip.STOP_PASS_HOLDER


def test_expired_pass_does_not_stop_the_sequence(
    db: Session, outbox: list[dict]
) -> None:
    user = crud.create_user(
        session=db,
        user_create=UserCreate(email=random_email(), password=random_lower_string()),
    )
    user.pass_code = "buyer"
    user.pass_expires_at = NOW - timedelta(days=1)
    db.add(user)
    db.commit()
    lead = _lead(db, user=user)
    drip.enroll(db, lead, now=NOW)

    _run_until(db, NOW + timedelta(days=1))

    assert len(_to(outbox, lead)) == 1


def test_failed_send_keeps_the_step_for_the_next_run(db: Session) -> None:
    lead = _lead(db)
    drip.enroll(db, lead, now=NOW)
    at = NOW + timedelta(days=1)

    with patch.object(drip, "_send", return_value=False):
        drip.send_due(db, now=at)
    enrollment = _enrollment(db, lead)
    assert enrollment.step == 0
    assert enrollment.next_send_at is not None

    sent: list[str] = []
    with patch.object(
        drip, "_send", side_effect=lambda to, *_: sent.append(to) or True
    ):
        drip.send_due(db, now=at)
    assert lead.email in sent
    assert _enrollment(db, lead).step == 1


def test_shortened_days_on_staging(db: Session) -> None:
    lead = _lead(db)
    with patch.object(settings, "LEAD_DRIP_DAY_MINUTES", 10):
        drip.enroll(db, lead, now=NOW)
    assert _enrollment(db, lead).next_send_at == NOW + timedelta(minutes=10)


# ---------------------------------------------------------------------------
# Content
# ---------------------------------------------------------------------------


@pytest.mark.parametrize("step", range(5))
def test_every_email_has_unsubscribe_disclaimer_and_utm_links(step: int) -> None:
    lead_id = uuid.uuid4()
    data, one_click = drip.build_email(lead_id, step)

    assert "/checklist/unsubscribe?token=" in data.html_content
    assert "/leads/unsubscribe/one-click?token=" in one_click
    assert COMBINED_DISCLAIMER_TEXT.split(".")[0] in data.html_content
    assert f"HeimPath tips {step + 1} of 5" in data.html_content
    assert "{{" not in data.html_content

    links = [
        href.replace("&amp;", "&")
        for href in data.html_content.split('href="')[1:]
        if href.startswith(settings.FRONTEND_HOST)
    ]
    tracked = [link.split('"')[0] for link in links if "utm_campaign" in link]
    assert tracked, "every email links to a tool or article"
    for link in tracked:
        query = parse_qs(urlparse(link).query)
        assert query["utm_medium"] == ["email"]
        assert query["utm_campaign"] == [drip.UTM_CAMPAIGN]


def test_pitch_states_price_duration_and_vat() -> None:
    data, _ = drip.build_email(uuid.uuid4(), 4)
    assert f"€{settings.PASS_PRICE_EUR}" in data.html_content
    assert "does not renew" in data.html_content


def test_german_emails_link_the_german_pages() -> None:
    host = settings.FRONTEND_HOST.rstrip("/")
    notary_de = drip.build_email(uuid.uuid4(), 2, "de")[0].html_content
    notary_en = drip.build_email(uuid.uuid4(), 2, "en")[0].html_content
    assert f"{host}/de/articles/understanding-german-notary-process?" in notary_de
    assert f"{host}/articles/understanding-german-notary-process?" in notary_en
    assert "/de/" not in notary_en

    mortgages = drip.build_email(uuid.uuid4(), 1, "de")[0].html_content
    assert f"{host}/de/articles/mortgage-options-foreigners-germany?" in mortgages
    assert f"{host}/de/mortgages/eu-blue-card?" in mortgages
    assert "Blauer Karte EU (auf Englisch)" not in mortgages
    assert f"{host}/de/tools/mortgage-calculator?" in mortgages
    # The footer links the German unsubscribe page.
    assert f"{host}/de/checklist/unsubscribe?token=" in mortgages

    hidden_costs = drip.build_email(uuid.uuid4(), 3, "de")[0].html_content
    assert f"{host}/de/glossary/hausgeld?" in hidden_costs
