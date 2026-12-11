"""Notifications and dashboard activity in the reader's language (task #323)."""

import uuid
from datetime import date
from typing import Any

from fastapi.testclient import TestClient
from sqlmodel import Session

from app import crud
from app.core.config import settings
from app.models import UserCreate
from app.models.notification import Notification, NotificationType
from app.services import notification_i18n, notification_service
from app.services.deadline_service import _reminder_copy
from app.services.notification_i18n import (
    date_value,
    notification_copy,
    per_language,
)
from tests.utils.utils import random_email, random_lower_string

API = settings.API_V1_STR
DE = {"Accept-Language": "de"}


def _user(client: TestClient, db: Session) -> tuple[dict[str, str], uuid.UUID]:
    """A new user with a pass (journeys need one) and their auth headers."""
    email = random_email()
    password = random_lower_string()
    user = crud.create_user(
        session=db, user_create=UserCreate(email=email, password=password)
    )
    user.pass_code = "buyer"
    db.add(user)
    db.commit()
    r = client.post(
        f"{API}/login/access-token", data={"username": email, "password": password}
    )
    return {"Authorization": f"Bearer {r.json()['access_token']}"}, user.id


def _notify(db: Session, user_id: uuid.UUID, key: str, **values: Any) -> None:
    notification_service.create_notification(
        db,
        user_id=user_id,
        type=NotificationType.CALCULATION_SAVED,
        action_url="/calculators",
        **notification_copy(key, **values),
    )


def _items(client: TestClient, headers: dict[str, str]) -> list[dict[str, Any]]:
    r = client.get(f"{API}/notifications/", headers=headers)
    assert r.status_code == 200
    items: list[dict[str, Any]] = r.json()["data"]
    return items


# ---------------------------------------------------------------------------
# Catalogue
# ---------------------------------------------------------------------------


def test_english_copy_matches_the_previous_text() -> None:
    assert notification_copy("evaluation_saved")["title"] == (
        "Property Evaluation Saved"
    )
    assert notification_copy("hidden_costs_saved", state_code="BY")["message"] == (
        "Your hidden cost calculation for BY has been saved."
    )
    pass_copy = notification_copy(
        "pass_expiring", ends_on=date_value(date(2026, 12, 1))
    )
    assert pass_copy["title"] == "Your HeimPath Pass ends on 01 December 2026"
    assert _reminder_copy(1)["title"] == "Journey deadline in 1 day"
    assert _reminder_copy(30)["title"] == "Journey deadline in 30 days"
    assert _reminder_copy(90)["message"].startswith("90 days until your target")


def test_every_german_entry_has_the_english_placeholders() -> None:
    english = notification_i18n._catalogue("en")
    german = notification_i18n._catalogue("de")
    for section in ("notifications", "activity"):
        assert set(german[section]) == set(english[section])
    for key, entry in english["notifications"].items():
        for field in ("title", "message"):
            placeholders = {p for p in ("{days}", "{ends_on}") if p in entry[field]}
            for p in placeholders:
                assert p in german["notifications"][key][field], (key, field)


def test_render_in_german() -> None:
    params = notification_copy("pass_expiring", ends_on=date_value(date(2026, 12, 1)))[
        "params"
    ]
    assert notification_i18n.render(params, "de") == (
        "Ihr HeimPath Pass endet am 1. Dezember 2026",
        notification_i18n._catalogue("de")["notifications"]["pass_expiring"]["message"],
    )
    step = notification_copy(
        "step_completed",
        step_title=per_language(lambda lang: {"en": "Find", "de": "Finden"}[lang]),
    )
    assert step["message"] == 'You completed "Find" in your property journey.'
    assert notification_i18n.render(step["params"], "de") == (
        "Schritt abgeschlossen",
        "Sie haben „Finden“ in Ihrem Kaufplan abgeschlossen.",
    )


def test_render_keeps_stored_text_for_unknown_params() -> None:
    assert notification_i18n.render(None, "de") is None
    assert notification_i18n.render({"key": "no_such_key"}, "de") is None
    assert notification_i18n.render({"key": "law_bookmarked"}, "de") is None


# ---------------------------------------------------------------------------
# API
# ---------------------------------------------------------------------------


def test_notifications_in_german_and_english(client: TestClient, db: Session) -> None:
    headers, user_id = _user(client, db)
    _notify(db, user_id, "roi_saved")

    [english] = _items(client, headers)
    assert english["title"] == "ROI Calculation Saved"
    assert english["message"] == "Your ROI analysis has been saved."

    [german] = _items(client, {**headers, **DE})
    assert german["title"] == "Renditeberechnung gespeichert"
    assert german["message"] == "Ihre Renditeanalyse wurde gespeichert."

    # The stored text stays English.
    row = db.get(Notification, uuid.UUID(german["id"]))
    assert row is not None
    assert row.title == "ROI Calculation Saved"
    assert row.params == {"key": "roi_saved", "values": {}}


def test_saved_language_is_used_without_accept_language(
    client: TestClient, db: Session
) -> None:
    headers, user_id = _user(client, db)
    r = client.patch(
        f"{API}/users/me", headers=headers, json={"preferred_language": "de"}
    )
    assert r.status_code == 200
    _notify(db, user_id, "hidden_costs_saved", state_code="BE")

    [item] = _items(client, headers)
    assert item["title"] == "Berechnung gespeichert"
    assert item["message"] == (
        "Ihre Berechnung der Kaufnebenkosten für BE wurde gespeichert."
    )


def test_old_notifications_without_params_stay_english(
    client: TestClient, db: Session
) -> None:
    headers, user_id = _user(client, db)
    db.add(
        Notification(
            user_id=user_id,
            type=NotificationType.DOCUMENT_TRANSLATED.value,
            title="Document Translated",
            message="Your document has been translated.",
            is_read=False,
        )
    )
    db.commit()

    [item] = _items(client, {**headers, **DE})
    assert item["title"] == "Document Translated"
    assert item["message"] == "Your document has been translated."


def test_mark_read_answers_in_german(client: TestClient, db: Session) -> None:
    headers, user_id = _user(client, db)
    _notify(db, user_id, "evaluation_saved")
    [item] = _items(client, headers)

    r = client.put(f"{API}/notifications/{item['id']}/read", headers={**headers, **DE})
    assert r.status_code == 200
    assert r.json()["title"] == "Bewertung gespeichert"
    assert r.json()["is_read"] is True


def test_step_completed_notification_and_activity_in_german(
    client: TestClient, db: Session
) -> None:
    headers, _ = _user(client, db)
    journey = client.post(
        f"{API}/journeys/",
        headers=headers,
        json={
            "title": "Mein Immobilienkauf",
            "questionnaire": {
                "property_type": "apartment",
                "property_location": "BE",
                "financing_type": "mortgage",
                "is_first_time_buyer": True,
                "has_german_residency": True,
                "budget_euros": 300000,
            },
        },
    ).json()
    english_step = client.get(
        f"{API}/journeys/{journey['id']}", headers=headers
    ).json()["steps"][0]
    german_step = client.get(
        f"{API}/journeys/{journey['id']}", headers={**headers, **DE}
    ).json()["steps"][0]
    r = client.patch(
        f"{API}/journeys/{journey['id']}/steps/{english_step['id']}",
        headers=headers,
        json={"status": "completed"},
    )
    assert r.status_code == 200

    [english] = _items(client, headers)
    assert english["title"] == "Step Completed"
    step_title = english_step["title"]
    assert english["message"] == (
        f'You completed "{step_title}" in your property journey.'
    )
    [german] = _items(client, {**headers, **DE})
    assert german["title"] == "Schritt abgeschlossen"
    assert german["message"] == (
        f"Sie haben „{german_step['title']}“ in Ihrem Kaufplan abgeschlossen."
    )

    def labels(extra: dict[str, str]) -> dict[str, str]:
        data = client.get(f"{API}/dashboard/", headers={**headers, **extra}).json()
        return {a["activity_type"]: a["title"] for a in data["recent_activity"]}

    assert labels({}) == {
        "journey_started": "Started journey",
        "step_completed": "Completed step",
    }
    assert labels(DE) == {
        "journey_started": "Kaufplan gestartet",
        "step_completed": "Schritt abgeschlossen",
    }
