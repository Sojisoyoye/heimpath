"""Checklist lead magnet with double opt-in (task #315)."""

from pathlib import Path
from unittest.mock import MagicMock, patch

import pdfplumber
import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app import crud
from app.core.config import settings
from app.models import DripEnrollment, Lead, UserCreate
from app.services import lead_service, rate_limit_service
from tests.utils.utils import random_email, random_lower_string

API = f"{settings.API_V1_STR}/leads"


@pytest.fixture(autouse=True)
def no_ip_rate_limit() -> None:
    """Every test signs up from the test client's IP; don't let the hourly
    per-IP limit (10 signups) fail the later tests."""
    unlocked = MagicMock(is_locked=False)
    with patch.object(rate_limit_service, "record_lead_ip", return_value=unlocked):
        yield


@pytest.fixture
def sent() -> list[dict]:
    """Capture outgoing lead emails instead of sending them."""
    calls: list[dict] = []

    def fake_send(email_to: str, data, unsubscribe_url=None) -> None:  # type: ignore[no-untyped-def]
        calls.append(
            {
                "to": email_to,
                "subject": data.subject,
                "html": data.html_content,
                "unsubscribe": unsubscribe_url,
            }
        )

    with patch.object(lead_service, "_send", side_effect=fake_send):
        yield calls


def _signup(client: TestClient, email: str, **extra: object):
    return client.post(f"{API}/", json={"email": email, "consent": True, **extra})


def _lead(db: Session, email: str) -> Lead | None:
    db.expire_all()
    return db.exec(select(Lead).where(Lead.email == email.lower())).first()


def test_consent_text_endpoint(client: TestClient) -> None:
    body = client.get(f"{API}/consent").json()
    assert body["consent_text"] == lead_service.CONSENT_TEXT
    assert "Checklist" in body["checklist_title"]


def test_signup_stores_consent_and_sends_confirmation(
    client: TestClient, db: Session, sent: list[dict]
) -> None:
    email = random_email().upper()
    r = _signup(client, email, utm_source="reddit")

    assert r.status_code == 202
    lead = _lead(db, email)
    assert lead is not None
    assert lead.email == email.lower()
    assert lead.confirmed_at is None
    assert lead.consent_text == lead_service.CONSENT_TEXT
    assert lead.utm == {"utm_source": "reddit"}
    assert len(sent) == 1
    assert sent[0]["subject"] == "Confirm to get your checklist"
    assert "/checklist/confirm?token=" in sent[0]["html"]
    assert sent[0]["unsubscribe"] is None


def test_consent_is_required(client: TestClient, db: Session, sent: list[dict]) -> None:
    email = random_email()
    r = client.post(f"{API}/", json={"email": email, "consent": False})
    assert r.status_code == 400
    assert r.json()["detail"]["code"] == "consent_required"
    assert _lead(db, email) is None
    assert sent == []


def test_honeypot_stores_nothing(
    client: TestClient, db: Session, sent: list[dict]
) -> None:
    email = random_email()
    r = _signup(client, email, website="http://spam.example")
    assert r.status_code == 202
    assert _lead(db, email) is None
    assert sent == []


def test_confirm_sends_checklist_once(
    client: TestClient, db: Session, sent: list[dict]
) -> None:
    email = random_email()
    _signup(client, email)
    lead = _lead(db, email)
    assert lead is not None
    token = lead_service.confirm_token(lead.id)

    r = client.post(f"{API}/confirm", json={"token": token})

    assert r.status_code == 200
    assert r.json()["download_url"].endswith(lead_service.CHECKLIST_FILE)
    assert _lead(db, email).confirmed_at is not None  # type: ignore[union-attr]
    checklist = [m for m in sent if m["subject"].startswith("Your ")]
    assert len(checklist) == 1
    assert f"/downloads/{lead_service.CHECKLIST_FILE}" in checklist[0]["html"]
    assert "/checklist/unsubscribe?token=" in checklist[0]["html"]
    assert "/leads/unsubscribe/one-click?token=" in checklist[0]["unsubscribe"]

    # Opening the link again still works but sends nothing new.
    again = client.post(f"{API}/confirm", json={"token": token})
    assert again.status_code == 200
    assert len([m for m in sent if m["subject"].startswith("Your ")]) == 1

    # Confirming enrolls the lead in the drip sequence (#316), once.
    enrollments = db.exec(
        select(DripEnrollment).where(DripEnrollment.lead_id == lead.id)
    ).all()
    assert len(enrollments) == 1
    assert enrollments[0].step == 0
    assert enrollments[0].next_send_at is not None


@pytest.mark.usefixtures("sent")
def test_invalid_or_wrong_purpose_token_is_rejected(
    client: TestClient, db: Session
) -> None:
    email = random_email()
    _signup(client, email)
    lead = _lead(db, email)
    assert lead is not None
    assert client.post(f"{API}/confirm", json={"token": "nope"}).status_code == 400
    # An unsubscribe token must not confirm.
    wrong = lead_service.unsubscribe_token(lead.id)
    assert client.post(f"{API}/confirm", json={"token": wrong}).status_code == 400


def test_confirmed_lead_signing_up_again_gets_the_checklist(
    client: TestClient, db: Session, sent: list[dict]
) -> None:
    email = random_email()
    _signup(client, email)
    lead = _lead(db, email)
    assert lead is not None
    client.post(f"{API}/confirm", json={"token": lead_service.confirm_token(lead.id)})
    sent.clear()

    r = _signup(client, email)

    assert r.status_code == 202
    assert [m["subject"] for m in sent] == [f"Your {lead_service.CHECKLIST_TITLE}"]


@pytest.mark.usefixtures("sent")
def test_unsubscribe_page_and_one_click(client: TestClient, db: Session) -> None:
    email = random_email()
    _signup(client, email)
    lead = _lead(db, email)
    assert lead is not None
    token = lead_service.unsubscribe_token(lead.id)

    r = client.post(f"{API}/unsubscribe", json={"token": token})
    assert r.status_code == 200
    assert _lead(db, email).unsubscribed_at is not None  # type: ignore[union-attr]

    one_click = client.post(f"{API}/unsubscribe/one-click", params={"token": token})
    assert one_click.status_code == 200
    assert client.post(f"{API}/unsubscribe", json={"token": "bad"}).status_code == 400


def test_unsubscribed_lead_must_confirm_again(
    client: TestClient, db: Session, sent: list[dict]
) -> None:
    email = random_email()
    _signup(client, email)
    lead = _lead(db, email)
    assert lead is not None
    client.post(f"{API}/confirm", json={"token": lead_service.confirm_token(lead.id)})
    client.post(
        f"{API}/unsubscribe", json={"token": lead_service.unsubscribe_token(lead.id)}
    )
    sent.clear()

    _signup(client, email)

    fresh = _lead(db, email)
    assert fresh is not None
    assert fresh.confirmed_at is None
    assert fresh.unsubscribed_at is None
    assert [m["subject"] for m in sent] == ["Confirm to get your checklist"]


@pytest.mark.usefixtures("sent")
def test_new_account_is_linked_to_its_lead(client: TestClient, db: Session) -> None:
    email = random_email()
    _signup(client, email)

    user = crud.create_user(
        session=db,
        user_create=UserCreate(email=email, password=random_lower_string()),
    )

    lead = _lead(db, email)
    assert lead is not None
    assert lead.user_id == user.id


# ---------------------------------------------------------------------------
# Language (task #323)
# ---------------------------------------------------------------------------


def test_signup_stores_the_language_and_emails_in_it(
    client: TestClient, db: Session, sent: list[dict]
) -> None:
    email = random_email()
    r = _signup(client, email, language="de")

    assert r.status_code == 202
    lead = _lead(db, email)
    assert lead is not None
    assert lead.language == "de"
    assert lead.consent_text == lead_service.CONSENT_TEXTS["de"]
    assert sent[0]["subject"] == "Jetzt bestätigen und Checkliste erhalten"
    # German leads get the German confirm and unsubscribe pages.
    assert "/de/checklist/confirm?token=" in sent[0]["html"]

    r = client.post(
        f"{API}/confirm", json={"token": lead_service.confirm_token(lead.id)}
    )
    assert sent[-1]["subject"].startswith("Ihre Expat-Checkliste 2026")
    assert "HeimPath-Tipps abbestellen" in sent[-1]["html"]
    assert "/de/checklist/unsubscribe?token=" in sent[-1]["html"]
    # ... and the German checklist PDF, on the confirm page and in the email.
    german_pdf = lead_service.CHECKLIST_FILES["de"]
    assert r.json()["download_url"].endswith(f"/downloads/{german_pdf}")
    assert f"/downloads/{german_pdf}" in sent[-1]["html"]
    assert lead_service.CHECKLIST_FILE not in sent[-1]["html"]
    assert "auf Englisch" not in sent[-1]["html"]


def test_form_messages_follow_the_request_language(client: TestClient) -> None:
    german = {"Accept-Language": "de"}
    body = client.get(f"{API}/consent", headers=german).json()
    assert body["consent_text"] == lead_service.CONSENT_TEXTS["de"]

    r = client.post(
        f"{API}/", json={"email": random_email(), "consent": False}, headers=german
    )
    assert r.status_code == 400
    assert r.json()["detail"]["message"].startswith("Bitte setzen Sie das Häkchen")

    r = client.post(f"{API}/confirm", json={"token": "nope"}, headers=german)
    assert r.json()["detail"]["message"].startswith("Dieser Link ist ungültig")


def test_signup_without_language_is_english(
    client: TestClient, db: Session, sent: list[dict]
) -> None:
    email = random_email()
    _signup(client, email)
    lead = _lead(db, email)
    assert lead is not None
    assert lead.language == "en"
    assert lead.consent_text == lead_service.CONSENT_TEXT
    assert sent[0]["subject"] == "Confirm to get your checklist"
    assert "/de/" not in sent[0]["html"]


@pytest.mark.usefixtures("sent")
def test_signup_rejects_an_unsupported_language(
    client: TestClient, db: Session
) -> None:
    email = random_email()
    assert _signup(client, email, language="fr").status_code == 422
    assert _lead(db, email) is None


def test_signing_up_again_updates_the_language(
    client: TestClient, db: Session, sent: list[dict]
) -> None:
    email = random_email()
    _signup(client, email)
    lead = _lead(db, email)
    assert lead is not None
    client.post(f"{API}/confirm", json={"token": lead_service.confirm_token(lead.id)})
    sent.clear()

    _signup(client, email, language="de")

    assert _lead(db, email).language == "de"  # type: ignore[union-attr]
    assert [m["subject"] for m in sent] == [
        "Ihre Expat-Checkliste 2026 für den Immobilienkauf in Deutschland"
    ]


DOWNLOADS = Path(__file__).resolve().parents[4] / "frontend" / "public" / "downloads"


@pytest.mark.parametrize(
    ("language", "expected"),
    [
        ("en", "2026 Expat Checklist for Buying Property in Germany"),
        ("de", "Checkliste 2026 für den Immobilienkauf in Deutschland als Expat"),
    ],
)
def test_each_language_has_its_checklist_pdf(language: str, expected: str) -> None:
    """The file every lead language links exists, in that language, on two
    pages. Built by frontend/scripts/build-checklist-pdf.mjs."""
    path = DOWNLOADS / lead_service.CHECKLIST_FILES[language]
    if not DOWNLOADS.is_dir():
        pytest.skip("frontend/public/downloads is not checked out")
    with pdfplumber.open(path) as pdf:
        assert len(pdf.pages) == 2
        text = " ".join((page.extract_text() or "") for page in pdf.pages)
    assert expected in " ".join(text.split())
    if language == "de":
        assert "Grunderwerbsteuer" in text
        assert "Fälligkeitsmitteilung" in text
        assert "Before you start looking" not in text
