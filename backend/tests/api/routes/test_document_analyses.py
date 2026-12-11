"""The document endpoints return the stored AI analyses of a translation.

The Documents page shows the Kaufvertrag analysis or the document-type
analysis in its "AI Analysis" tab; both come from the document_translation
row and were missing from the detail and translation responses.
"""

import uuid
from collections.abc import AsyncGenerator, Generator
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import NullPool
from sqlmodel import Session

from app import crud
from app.api.deps import get_async_db
from app.core.config import settings
from app.main import app
from app.models import UserCreate
from app.models.document import (
    Document,
    DocumentStatus,
    DocumentTranslation,
    DocumentType,
)
from tests.utils.utils import random_email, random_lower_string

BASE = f"{settings.API_V1_STR}/documents"

_KAUFVERTRAG_ANALYSIS = {
    "summary": "Ein üblicher Kaufvertrag über eine Eigentumswohnung.",
    "analyzed_clauses": [
        {
            "section_name": "Gewährleistung",
            "section_name_en": "Warranty",
            "original_text": "Keine Gewährleistung.",
            "plain_english_explanation": "Die Gewährleistung ist ausgeschlossen.",
            "risk_level": "high",
            "risk_reason": "Sie tragen das Risiko verdeckter Mängel.",
            "is_unusual": True,
            "unusual_terms": ["Gewährleistungsausschluss"],
            "page_number": 2,
        }
    ],
    "notary_checklist": [
        {
            "question": "Gibt es Lasten im Grundbuch?",
            "related_clause": "Grundbuch",
            "priority": "essential",
        }
    ],
    "overall_risk_assessment": "medium",
    "overall_risk_explanation": "Weitgehend üblich, ohne Gewährleistung.",
    "is_ai_generated": True,
}

_TYPE_ANALYSIS = {
    "monthly_rent": "950 EUR",
    "deposit": "2850 EUR",
    "is_ai_generated": True,
}

_GLOSSARY_LINKS = [
    {
        "term_de": "Kaution",
        "term_en": "Deposit",
        "slug": "kaution",
        "definition_short": "Security deposit.",
        "page_numbers": [1],
    }
]


@pytest.fixture(autouse=True)
def _unpooled_async_db() -> Generator[None, None, None]:
    """Serve these requests from unpooled connections.

    The app's pooled asyncpg connections are bound to the event loop that
    opened them; this module's TestClient loop must not leave any behind for
    the next module's client.
    """
    engine = create_async_engine(str(settings.ASYNC_DATABASE_URI), poolclass=NullPool)
    factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async def _get_db() -> AsyncGenerator[AsyncSession, None]:
        async with factory() as session:
            yield session

    app.dependency_overrides[get_async_db] = _get_db
    yield
    app.dependency_overrides.pop(get_async_db, None)


def _user_headers(client: TestClient, db: Session) -> tuple[dict[str, str], str]:
    """Create a user and return auth headers and the user id."""
    email = random_email()
    password = random_lower_string()
    user = crud.create_user(
        session=db, user_create=UserCreate(email=email, password=password)
    )
    r = client.post(
        f"{settings.API_V1_STR}/login/access-token",
        data={"username": email, "password": password},
    )
    return {"Authorization": f"Bearer {r.json()['access_token']}"}, str(user.id)


def _completed_document(
    db: Session,
    user_id: str,
    document_type: DocumentType,
    **analyses: object,
) -> Document:
    """A completed document with a translation holding the given analyses."""
    document = Document(
        user_id=uuid.UUID(user_id),
        original_filename="vertrag.pdf",
        stored_filename=f"{uuid.uuid4()}.pdf",
        file_path="/tmp/does-not-exist.pdf",
        file_size_bytes=1024,
        page_count=1,
        document_type=document_type.value,
        status=DocumentStatus.COMPLETED.value,
    )
    db.add(document)
    db.flush()
    db.add(
        DocumentTranslation(
            document_id=document.id,
            source_language="de",
            target_language="en",
            language="de",
            translated_pages=[
                {"page_number": 1, "original_text": "Text", "translated_text": "Text"}
            ],
            clauses_detected=[],
            risk_warnings=[],
            processing_completed_at=datetime.now(timezone.utc),
            **analyses,
        )
    )
    db.commit()
    db.refresh(document)
    return document


def test_detail_includes_kaufvertrag_analysis(client: TestClient, db: Session) -> None:
    headers, user_id = _user_headers(client, db)
    document = _completed_document(
        db,
        user_id,
        DocumentType.KAUFVERTRAG,
        kaufvertrag_analysis=_KAUFVERTRAG_ANALYSIS,
        glossary_links=_GLOSSARY_LINKS,
    )

    r = client.get(f"{BASE}/{document.id}", headers=headers)

    assert r.status_code == 200
    translation = r.json()["translation"]
    assert translation["language"] == "de"
    assert translation["kaufvertrag_analysis"] == _KAUFVERTRAG_ANALYSIS
    assert translation["type_analysis"] is None
    assert translation["glossary_links"] == _GLOSSARY_LINKS


def test_detail_includes_type_analysis(client: TestClient, db: Session) -> None:
    headers, user_id = _user_headers(client, db)
    document = _completed_document(
        db, user_id, DocumentType.MIETVERTRAG, type_analysis=_TYPE_ANALYSIS
    )

    r = client.get(f"{BASE}/{document.id}", headers=headers)

    assert r.status_code == 200
    translation = r.json()["translation"]
    assert translation["type_analysis"] == _TYPE_ANALYSIS
    assert translation["kaufvertrag_analysis"] is None


def test_detail_without_analyses_returns_null(client: TestClient, db: Session) -> None:
    headers, user_id = _user_headers(client, db)
    document = _completed_document(db, user_id, DocumentType.UNKNOWN)

    r = client.get(f"{BASE}/{document.id}", headers=headers)

    assert r.status_code == 200
    translation = r.json()["translation"]
    assert translation["kaufvertrag_analysis"] is None
    assert translation["type_analysis"] is None
    assert translation["glossary_links"] == []


def test_malformed_kaufvertrag_analysis_is_omitted(
    client: TestClient, db: Session
) -> None:
    """A stored AI answer that does not fit the schema must not cause a 500."""
    headers, user_id = _user_headers(client, db)
    document = _completed_document(
        db,
        user_id,
        DocumentType.KAUFVERTRAG,
        kaufvertrag_analysis={**_KAUFVERTRAG_ANALYSIS, "overall_risk_assessment": "?"},
    )

    r = client.get(f"{BASE}/{document.id}", headers=headers)

    assert r.status_code == 200
    assert r.json()["translation"]["kaufvertrag_analysis"] is None


def test_translation_endpoint_includes_analyses(
    client: TestClient, db: Session
) -> None:
    headers, user_id = _user_headers(client, db)
    document = _completed_document(
        db,
        user_id,
        DocumentType.KAUFVERTRAG,
        kaufvertrag_analysis=_KAUFVERTRAG_ANALYSIS,
    )

    r = client.get(f"{BASE}/{document.id}/translation", headers=headers)

    assert r.status_code == 200
    assert r.json()["kaufvertrag_analysis"] == _KAUFVERTRAG_ANALYSIS


def test_shared_preview_still_hides_analyses(client: TestClient, db: Session) -> None:
    headers, user_id = _user_headers(client, db)
    document = _completed_document(
        db,
        user_id,
        DocumentType.KAUFVERTRAG,
        kaufvertrag_analysis=_KAUFVERTRAG_ANALYSIS,
        glossary_links=_GLOSSARY_LINKS,
    )
    r = client.post(f"{BASE}/{document.id}/share", headers=headers)
    share_id = r.json()["share_id"]

    r = client.get(f"{BASE}/shared/{share_id}")

    assert r.status_code == 200
    translation = r.json()["translation"]
    assert translation["kaufvertrag_analysis"] is None
    assert translation["type_analysis"] is None
    assert translation["glossary_links"] == []


def test_shared_preview_exposes_no_owner_data(client: TestClient, db: Session) -> None:
    """The public share pins its field set and carries no owner data."""
    headers, user_id = _user_headers(client, db)
    document = _completed_document(db, user_id, DocumentType.MIETVERTRAG)
    document.original_filename = "Mietvertrag Erika Mustermann Hauptstr 5.pdf"
    document.error_message = "stale error"
    db.add(document)
    db.commit()
    r = client.post(f"{BASE}/{document.id}/share", headers=headers)
    share_id = r.json()["share_id"]

    r = client.get(f"{BASE}/shared/{share_id}")

    assert r.status_code == 200
    data = r.json()
    assert set(data) == {
        "id",
        "original_filename",
        "file_size_bytes",
        "page_count",
        "document_type",
        "status",
        "error_message",
        "share_id",
        "journey_step_id",
        "created_at",
        "expires_at",
        "translation",
        "requires_subscription",
        "upgrade_cta",
    }
    assert set(data["translation"]) == {
        "id",
        "document_id",
        "source_language",
        "target_language",
        "language",
        "translated_pages",
        "clauses_detected",
        "risk_warnings",
        "kaufvertrag_analysis",
        "type_analysis",
        "glossary_links",
        "processing_started_at",
        "processing_completed_at",
        "requires_manual_review",
        "translation_confidence_score",
        "partial_translation_coverage",
        "disclaimer",
    }
    assert data["original_filename"] == "document.pdf"
    assert data["journey_step_id"] is None
    assert data["error_message"] is None
    assert data["translation"]["language"] == "de"
    body = r.text
    assert "Mustermann" not in body
    assert user_id not in body
    assert "@" not in body
