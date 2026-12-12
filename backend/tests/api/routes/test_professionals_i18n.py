"""Professionals in the reader's language (task #323): bios, reviews, languages.

The AI provider is faked: ``_get_anthropic_client`` returns a placeholder and
``_call_claude`` answers with a marked-up "translation".
"""

import uuid
from collections.abc import Generator
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete
from sqlmodel import Session

from app import crud
from app.core.config import settings
from app.models import UserCreate
from app.models.content_translation import ContentTranslation
from app.models.professional import Professional, ProfessionalReview
from app.services import content_translation_service
from tests.utils.utils import random_email, random_lower_string

URL = f"{settings.API_V1_STR}/professionals"
GERMAN = {"Accept-Language": "de"}
ENGLISH = {"Accept-Language": "en"}
BIO = "Advises foreign buyers on purchase contracts and land register entries."
GERMAN_BIO = "Berät ausländische Käufer zu Kaufverträgen und Grundbucheinträgen."
REVIEW = "Explained every clause before the notary appointment."


@pytest.fixture
def calls(monkeypatch: pytest.MonkeyPatch) -> list[tuple[str, str]]:
    seen: list[tuple[str, str]] = []

    def fake(_client: object, text: str, target: str) -> dict[str, Any]:
        seen.append((text, target))
        source = "de" if text == GERMAN_BIO else "en"
        if source == target:
            return {"source_language": source, "translated_text": text}
        return {"source_language": source, "translated_text": f"[{target}] {text}"}

    monkeypatch.setattr(
        content_translation_service, "_get_anthropic_client", lambda: object()
    )
    monkeypatch.setattr(content_translation_service, "_call_claude", fake)
    return seen


@pytest.fixture
def professional(db: Session) -> Generator[Professional, None, None]:
    user = crud.create_user(
        session=db,
        user_create=UserCreate(email=random_email(), password=random_lower_string()),
    )
    pro = Professional(
        id=uuid.uuid4(),
        name=f"I18n Lawyer {uuid.uuid4().hex[:8]}",
        type="lawyer",
        city="Leipzig",
        languages=["de", "en", "hi"],
        description=BIO,
        is_verified=True,
        average_rating=5.0,
        review_count=1,
    )
    db.add(pro)
    db.flush()
    db.add(
        ProfessionalReview(
            professional_id=pro.id, user_id=user.id, rating=5, comment=REVIEW
        )
    )
    db.commit()
    db.refresh(pro)
    yield pro
    db.execute(delete(ContentTranslation))
    db.delete(pro)
    db.commit()


def test_german_reader_gets_translated_bio_and_reviews(
    client: TestClient, professional: Professional, calls: list[tuple[str, str]]
) -> None:
    r = client.get(f"{URL}/{professional.id}", headers=GERMAN)

    assert r.status_code == 200
    data = r.json()
    assert data["description"] == BIO  # the original is untouched
    assert data["description_localized"] == {
        "text": f"[de] {BIO}",
        "original": BIO,
        "is_machine_translated": True,
    }
    [review] = data["reviews"]
    assert review["comment"] == REVIEW
    assert review["comment_localized"]["text"] == f"[de] {REVIEW}"
    assert review["comment_localized"]["is_machine_translated"] is True
    assert sorted(calls) == sorted([(BIO, "de"), (REVIEW, "de")])

    # Second view: served from the cache.
    again = client.get(f"{URL}/{professional.id}", headers=GERMAN).json()
    assert again["description_localized"]["text"] == f"[de] {BIO}"
    assert len(calls) == 2


def test_english_reader_sees_the_english_original(
    client: TestClient, professional: Professional, calls: list[tuple[str, str]]
) -> None:
    data = client.get(f"{URL}/{professional.id}", headers=ENGLISH).json()

    assert data["description_localized"] == {
        "text": BIO,
        "original": BIO,
        "is_machine_translated": False,
    }
    assert data["reviews"][0]["comment_localized"]["is_machine_translated"] is False
    # The model said "already English"; that is cached, so no second call.
    client.get(f"{URL}/{professional.id}", headers=ENGLISH)
    assert sorted(calls) == sorted([(BIO, "en"), (REVIEW, "en")])


def test_provided_german_bio_wins(
    client: TestClient,
    db: Session,
    professional: Professional,
    calls: list[tuple[str, str]],
) -> None:
    professional.description_de = GERMAN_BIO
    db.commit()

    data = client.get(f"{URL}/{professional.id}", headers=GERMAN).json()

    assert data["description_localized"] == {
        "text": GERMAN_BIO,
        "original": GERMAN_BIO,
        "is_machine_translated": False,
    }
    assert (BIO, "de") not in calls
    # English readers still get the original English bio.
    english = client.get(f"{URL}/{professional.id}", headers=ENGLISH).json()
    assert english["description_localized"]["text"] == BIO


def test_german_only_bio_is_translated_for_english_readers(
    client: TestClient,
    db: Session,
    professional: Professional,
    calls: list[tuple[str, str]],
) -> None:
    professional.description = None
    professional.description_de = GERMAN_BIO
    db.commit()

    data = client.get(f"{URL}/{professional.id}", headers=ENGLISH).json()

    assert data["description_localized"]["text"] == f"[en] {GERMAN_BIO}"
    assert data["description_localized"]["original"] == GERMAN_BIO
    assert (GERMAN_BIO, "en") in calls


def test_provider_failure_still_shows_the_page(
    client: TestClient, professional: Professional, monkeypatch: pytest.MonkeyPatch
) -> None:
    def broken(*_args: object) -> dict[str, Any]:
        raise RuntimeError("provider down")

    monkeypatch.setattr(
        content_translation_service, "_get_anthropic_client", lambda: object()
    )
    monkeypatch.setattr(content_translation_service, "_call_claude", broken)

    r = client.get(f"{URL}/{professional.id}", headers=GERMAN)

    assert r.status_code == 200
    assert r.json()["description_localized"]["text"] == BIO
    assert r.json()["description_localized"]["is_machine_translated"] is False
    content_translation_service.anthropic_breaker.close()


def test_list_uses_cached_translations_only(
    client: TestClient, professional: Professional, calls: list[tuple[str, str]]
) -> None:
    params = {"city": "Leipzig", "page_size": 100}

    def listed() -> dict[str, Any]:
        rows = client.get(f"{URL}/", params=params, headers=GERMAN).json()["data"]
        return next(p for p in rows if p["id"] == str(professional.id))

    assert listed()["description_localized"]["is_machine_translated"] is False
    assert calls == []

    client.get(f"{URL}/{professional.id}", headers=GERMAN)  # fills the cache
    assert listed()["description_localized"]["text"] == f"[de] {BIO}"


def test_api_returns_language_codes(
    client: TestClient, professional: Professional
) -> None:
    data = client.get(f"{URL}/{professional.id}").json()
    assert data["languages"] == ["de", "en", "hi"]

    options = client.get(f"{URL}/filters").json()
    assert {"de", "en", "hi"} <= set(options["languages"])


@pytest.mark.parametrize("value", ["hi", "Hindi", "hindi"])
def test_language_filter_takes_codes_and_names(
    client: TestClient, professional: Professional, value: str
) -> None:
    rows = client.get(f"{URL}/", params={"language": value, "page_size": 100}).json()[
        "data"
    ]

    assert str(professional.id) in {p["id"] for p in rows}
    assert all("hi" in p["languages"] for p in rows)


def test_admin_saves_codes_and_german_bio(
    client: TestClient, superuser_token_headers: dict[str, str]
) -> None:
    r = client.post(
        f"{URL}/",
        json={
            "name": "Notarin Berg",
            "type": "notary",
            "city": "Dresden",
            "languages": ["Deutsch", "en", "English"],
            "description": BIO,
            "description_de": GERMAN_BIO,
        },
        headers=superuser_token_headers,
    )

    assert r.status_code == 201
    data = r.json()
    assert data["languages"] == ["de", "en"]
    assert data["description_de"] == GERMAN_BIO

    r = client.put(
        f"{URL}/{data['id']}",
        json={"languages": ["fr"]},
        headers=superuser_token_headers,
    )
    assert r.json()["languages"] == ["fr"]
    assert r.json()["description_de"] == GERMAN_BIO

    r = client.put(
        f"{URL}/{data['id']}",
        json={"description_de": "  "},
        headers=superuser_token_headers,
    )
    assert r.json()["description_de"] is None

    client.delete(f"{URL}/{data['id']}", headers=superuser_token_headers)


def test_admin_rejects_unknown_languages(
    client: TestClient, superuser_token_headers: dict[str, str]
) -> None:
    r = client.post(
        f"{URL}/",
        json={
            "name": "Unknown",
            "type": "lawyer",
            "city": "Berlin",
            "languages": ["Klingon"],
        },
        headers=superuser_token_headers,
    )
    assert r.status_code == 422


def test_deleting_a_professional_drops_its_translations(
    client: TestClient,
    db: Session,
    superuser_token_headers: dict[str, str],
    professional: Professional,
    calls: list[tuple[str, str]],  # noqa: ARG001
) -> None:
    client.get(f"{URL}/{professional.id}", headers=GERMAN)
    assert db.query(ContentTranslation).count() == 2

    r = client.delete(f"{URL}/{professional.id}", headers=superuser_token_headers)

    assert r.status_code == 204
    assert db.query(ContentTranslation).count() == 0
