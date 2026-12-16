"""Buying-plan steps and tasks in the reader's language (task #323)."""

from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app import crud
from app.core.config import settings
from app.models import UserCreate
from app.models.journey import JourneyStep, JourneyTask
from app.services import journey_i18n
from tests.utils.utils import random_email, random_lower_string

API = f"{settings.API_V1_STR}/journeys"
NBSP = " "


@pytest.fixture
def user_headers(client: TestClient, db: Session) -> tuple[dict[str, str], Any]:
    """Log in a fresh pass holder; returns (headers, user)."""
    email = random_email()
    password = random_lower_string()
    user = crud.create_user(
        session=db, user_create=UserCreate(email=email, password=password)
    )
    user.pass_code = "buyer"  # journeys are a pass feature (#312)
    db.add(user)
    db.commit()
    r = client.post(
        f"{settings.API_V1_STR}/login/access-token",
        data={"username": email, "password": password},
    )
    return {"Authorization": f"Bearer {r.json()['access_token']}"}, user


def _create(
    client: TestClient, headers: dict[str, str], **questionnaire: Any
) -> dict[str, Any]:
    answers = {
        "property_location": "BE",
        "financing_type": "mortgage",
        "budget_euros": 300_000,
        **questionnaire,
    }
    r = client.post(
        f"{API}/",
        headers=headers,
        json={"title": "Mein Kaufplan", "questionnaire": answers},
    )
    assert r.status_code == 201, r.text
    return r.json()


def _detail(
    client: TestClient,
    headers: dict[str, str],
    journey_id: str,
    language: str | None = None,
) -> dict[str, Any]:
    if language is not None:
        headers = {**headers, "Accept-Language": language}
    r = client.get(f"{API}/{journey_id}", headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


def _step(detail: dict[str, Any], step_number: int) -> dict[str, Any]:
    return next(s for s in detail["steps"] if s["step_number"] == step_number)


def test_accept_language_de_shows_german_steps_and_tasks(
    client: TestClient, user_headers: Any
) -> None:
    headers, _ = user_headers
    journey = _create(client, headers)

    detail = _detail(client, headers, journey["id"], "de-DE,de;q=0.9,en;q=0.8")

    titles = [s["title"] for s in detail["steps"]]
    assert titles == [
        "Ihre Gesamtkosten ermitteln",
        "Finanzierung vorbereiten",
        "Wohnung finden und bewerten",
        "Unterlagen prüfen und Angebot abgeben",
        "Vertrag prüfen und beim Notar unterschreiben",
        "Steuer und Kaufpreis bezahlen",
        "Schlüssel übernehmen und Eintragung prüfen",
    ]
    total_cost = _step(detail, 1)
    assert total_cost["description"].startswith("Steuern und Gebühren")
    task = total_cost["tasks"][0]
    assert task["title"] == "Ihre gesamten Kaufkosten berechnen"
    assert task["description"].startswith("Etwa ")
    assert f"zusätzlich zu 300.000{NBSP}€ in Berlin" in task["description"]
    assert [t["title"] for t in _step(detail, 3)["tasks"]] == [
        "Wohnungen auf ImmoScout24 oder Immowelt in die engere Wahl nehmen",
        "Ihre Wunschwohnung bewerten",
    ]
    # Numbers, phases and the content key stay as they are.
    assert total_cost["content_key"] == "total_cost"
    assert total_cost["phase"] == "research"


def test_english_output_is_the_saved_text(
    client: TestClient, user_headers: Any
) -> None:
    headers, _ = user_headers
    journey = _create(client, headers)

    plain = _detail(client, headers, journey["id"])
    english = _detail(client, headers, journey["id"], "en")

    assert english == plain
    assert _step(plain, 1)["title"] == "Know your total cost"
    assert _step(plain, 1)["tasks"][0]["description"] == (
        "About €34,710 on top of €300,000 in Berlin, incl. agent commission if any."
    )


def test_english_cost_note_is_worked_out_again_for_old_saved_text(
    client: TestClient, db: Session, user_headers: Any
) -> None:
    """Plans saved with "EUR" amounts read with "€" like the rest of the app."""
    headers, _ = user_headers
    journey = _create(client, headers)
    task = db.exec(
        select(JourneyTask)
        .join(JourneyStep)
        .where(
            JourneyStep.journey_id == journey["id"],
            JourneyTask.task_key == "calculate_total_cost",
        )
    ).one()
    task.description = "About 34,710 EUR on top of 300,000 EUR in Berlin."
    db.add(task)
    db.commit()

    detail = _detail(client, headers, journey["id"], "en")

    assert _step(detail, 1)["tasks"][0]["description"] == (
        "About €34,710 on top of €300,000 in Berlin, incl. agent commission if any."
    )


def test_unknown_language_falls_back_to_english(
    client: TestClient, user_headers: Any
) -> None:
    headers, _ = user_headers
    journey = _create(client, headers)

    detail = _detail(client, headers, journey["id"], "fr-FR,fr;q=0.9")

    assert _step(detail, 1)["title"] == "Know your total cost"


def test_saved_language_is_used_without_accept_language(
    client: TestClient, db: Session, user_headers: Any
) -> None:
    headers, user = user_headers
    journey = _create(client, headers)
    user.preferred_language = "de"
    db.add(user)
    db.commit()

    assert _step(_detail(client, headers, journey["id"]), 1)["title"] == (
        "Ihre Gesamtkosten ermitteln"
    )
    # An unsupported header also falls back to the saved language...
    assert _step(_detail(client, headers, journey["id"], "fr"), 1)["title"] == (
        "Ihre Gesamtkosten ermitteln"
    )
    # ...but a supported one wins.
    assert _step(_detail(client, headers, journey["id"], "en"), 1)["title"] == (
        "Know your total cost"
    )


def test_house_plan_says_immobilie(client: TestClient, user_headers: Any) -> None:
    headers, _ = user_headers
    journey = _create(client, headers, property_type="house", budget_euros=0)

    detail = _detail(client, headers, journey["id"], "de")

    evaluate = _step(detail, 3)
    assert evaluate["title"] == "Immobilie finden und bewerten"
    assert [t["title"] for t in evaluate["tasks"]] == [
        "Immobilien auf ImmoScout24 oder Immowelt in die engere Wahl nehmen",
        "Ihre Wunschimmobilie bewerten",
    ]
    assert _step(detail, 7)["description"].startswith("Die Immobilie gehört Ihnen")
    # No budget: the note gives the state's transfer tax rate.
    assert _step(detail, 1)["tasks"][0]["description"] == (
        f"Die Grunderwerbsteuer in Berlin beträgt 6{NBSP}%."
    )


def test_tasks_without_a_template_key_keep_their_text(
    client: TestClient, db: Session, user_headers: Any
) -> None:
    headers, _ = user_headers
    journey = _create(client, headers)
    task = db.exec(
        select(JourneyTask)
        .join(JourneyStep)
        .where(
            JourneyStep.journey_id == journey["id"],
            JourneyTask.task_key == "set_aside_savings",
        )
    ).one()
    task.task_key = None
    task.title = "My own note"
    db.add(task)
    db.commit()

    detail = _detail(client, headers, journey["id"], "de")

    assert [t["title"] for t in _step(detail, 1)["tasks"]] == [
        "Ihre gesamten Kaufkosten berechnen",
        "My own note",
    ]


def test_list_next_step_and_task_update_follow_the_language(
    client: TestClient, user_headers: Any
) -> None:
    headers, _ = user_headers
    journey = _create(client, headers)
    de = {**headers, "Accept-Language": "de"}

    listed = client.get(f"{API}/", headers=de).json()["data"][0]
    assert listed["steps"][0]["title"] == "Ihre Gesamtkosten ermitteln"

    next_step = client.get(f"{API}/{journey['id']}/next-step", headers=de).json()
    assert next_step["step"]["title"] == "Ihre Gesamtkosten ermitteln"

    step = next_step["step"]
    r = client.patch(
        f"{API}/{journey['id']}/steps/{step['id']}/tasks/{step['tasks'][0]['id']}",
        headers=de,
        json={"is_completed": True},
    )
    assert r.json()["title"] == "Ihre gesamten Kaufkosten berechnen"

    # The only required task is done, so the plan moved on to step 2.
    dashboard = client.get(f"{settings.API_V1_STR}/dashboard/", headers=de).json()
    assert dashboard["journey"]["next_step_title"] == "Finanzierung vorbereiten"
    completed = [
        a
        for a in dashboard["recent_activity"]
        if a["activity_type"] == "step_completed"
    ]
    assert completed[0]["description"] == "Ihre Gesamtkosten ermitteln"


def test_rental_plan_in_german(client: TestClient, user_headers: Any) -> None:
    headers, _ = user_headers
    journey = _create(client, headers, journey_type="rental")

    detail = _detail(client, headers, journey["id"], "de")

    assert len(detail["steps"]) == 14
    first = _step(detail, 1)
    assert first["title"] == "Anforderungen an Ihre Mietwohnung festlegen"
    assert first["description"].startswith("Klären Sie Budget")
    assert first["tasks"][0]["title"] == (
        "Monatliches Mietbudget festlegen (Kaltmiete + Nebenkosten)"
    )
    assert _step(detail, 13)["title"] == "Wohnungsübergabe durchführen"
    assert _step(detail, 14)["tasks"][-1]["title"] == (
        f"Beim Rundfunkbeitrag anmelden – 18,36{NBSP}€ im Monat"
    )
    # The catalogue covers every rental step and task.
    english = _detail(client, headers, journey["id"], "en")
    for step in english["steps"]:
        german = _step(detail, step["step_number"])
        assert german["title"] != step["title"], step["content_key"]
        for en_task, de_task in zip(step["tasks"], german["tasks"], strict=True):
            assert de_task["title"] != en_task["title"], en_task["title"]


def test_rental_plan_english_text_is_unchanged(
    client: TestClient, user_headers: Any
) -> None:
    headers, _ = user_headers
    journey = _create(client, headers, journey_type="rental")

    detail = _detail(client, headers, journey["id"], "en")

    assert _step(detail, 1)["title"] == "Define Your Rental Requirements"
    assert _step(detail, 7)["tasks"][1]["title"] == (
        "Check Schönheitsreparaturen (cosmetic repair) clauses"
    )


def test_missing_german_string_falls_back_to_english(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    german = journey_i18n._catalogue("de")
    steps = dict(german["steps"])
    total_cost = {k: v for k, v in steps["total_cost"].items() if k != "title"}
    total_cost["tasks"] = {"set_aside_savings": "Nur Deutsch"}
    steps["total_cost"] = total_cost
    monkeypatch.setattr(
        journey_i18n, "_other_catalogue", lambda _language: {"steps": steps}
    )

    copy = journey_i18n.step_copy("total_cost", "de")

    assert copy is not None
    assert copy["title"] == "Know your total cost"
    assert copy["description"].startswith("Steuern und Gebühren")
    assert copy["tasks"] == {
        "calculate_total_cost": "Calculate your total buying cost",
        "set_aside_savings": "Nur Deutsch",
    }
    assert journey_i18n.note("transfer_tax_rate", "de", state="Bayern", rate="3.5") == (
        "Grunderwerbsteuer in Bayern is 3.5%."
    )


def test_catalogues_have_the_same_keys() -> None:
    def keys(catalogue: dict[str, Any]) -> set[str]:
        found = {f"notes.{k}" for k in catalogue["notes"]}
        for content_key, step in catalogue["steps"].items():
            found |= {f"{content_key}.{k}" for k in step if k != "tasks"}
            found |= {f"{content_key}.tasks.{k}" for k in step["tasks"]}
        return found

    assert keys(journey_i18n._catalogue("de")) == keys(journey_i18n._catalogue("en"))
