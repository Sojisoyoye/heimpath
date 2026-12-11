"""The API asks for AI output in the request language and stores it (task #323).

The Claude call itself is mocked; these tests check that the language from
Accept-Language (else the user's saved language, else English) reaches the
service and comes back with every result.
"""

import io
import uuid
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi.testclient import TestClient
from sqlmodel import Session

from app.core.config import settings
from app.models.contract import ContractAnalysis
from app.models.document import DocumentStatus, DocumentType
from app.services.rate_limit_service import RateLimitInfo
from tests.api.routes.test_contracts import _MOCK_ANALYSIS, _get_auth_headers
from tests.api.routes.test_documents import _MINIMAL_PDF as _PDF

CONTRACTS = f"{settings.API_V1_STR}/contracts"
DOCUMENTS = f"{settings.API_V1_STR}/documents"
_TEXT = "Kaufvertrag über die Wohnung Musterstraße 1, Berlin. Kaufpreis EUR 500.000."
_GERMAN = {"Accept-Language": "de-DE,de;q=0.9,en;q=0.8"}


def _analyze_text(
    client: TestClient, headers: dict[str, str]
) -> tuple[dict, AsyncMock]:
    mock = AsyncMock(return_value=_MOCK_ANALYSIS)
    with patch("app.services.contract_service.request_kaufvertrag_analysis", new=mock):
        r = client.post(
            f"{CONTRACTS}/analyze-text", json={"text": _TEXT}, headers=headers
        )
    assert r.status_code == 201
    return r.json(), mock


# --- contract explainer ------------------------------------------------------


def test_german_request_analyses_and_stores_german(
    client: TestClient, db: Session
) -> None:
    headers, _ = _get_auth_headers(client, db)
    data, mock = _analyze_text(client, {**headers, **_GERMAN})

    assert mock.await_args.args[1] == "de"
    assert data["language"] == "de"
    assert data["filename"].startswith("Kaufvertragsanalyse – ")
    record = db.get(ContractAnalysis, uuid.UUID(data["id"]))
    assert record is not None
    assert record.language == "de"


def test_english_request_is_unchanged(client: TestClient, db: Session) -> None:
    headers, _ = _get_auth_headers(client, db)
    data, mock = _analyze_text(client, {**headers, "Accept-Language": "en"})

    assert mock.await_args.args[1] == "en"
    assert data["language"] == "en"
    assert data["filename"].startswith("Kaufvertrag analysis – ")


def test_saved_preference_used_without_header(client: TestClient, db: Session) -> None:
    headers, _ = _get_auth_headers(client, db)
    r = client.patch(
        f"{settings.API_V1_STR}/users/me",
        json={"preferred_language": "de"},
        headers=headers,
    )
    assert r.status_code == 200
    data, _ = _analyze_text(client, headers)
    assert data["language"] == "de"


def test_language_in_detail_list_and_shared_view(
    client: TestClient, db: Session
) -> None:
    headers, _ = _get_auth_headers(client, db)
    created, _ = _analyze_text(client, {**headers, **_GERMAN})
    analysis_id = created["id"]

    # Read back in English: the stored language wins over the UI language.
    detail = client.get(f"{CONTRACTS}/{analysis_id}", headers=headers).json()
    assert detail["language"] == "de"
    listing = client.get(f"{CONTRACTS}/", headers=headers).json()["data"]
    assert [item["language"] for item in listing] == ["de"]

    share_id = client.post(f"{CONTRACTS}/{analysis_id}/share", headers=headers).json()[
        "share_id"
    ]
    shared = client.get(f"{CONTRACTS}/shared/{share_id}").json()
    assert shared["language"] == "de"


def test_rows_without_language_read_as_english(client: TestClient, db: Session) -> None:
    """Rows from before the column existed get the server default "en"."""
    headers, user_id = _get_auth_headers(client, db)
    record = ContractAnalysis(
        user_id=uuid.UUID(user_id),
        filename="Kaufvertrag analysis – 2026-01-01",
        analyzed_clauses=_MOCK_ANALYSIS["analyzed_clauses"],
        notary_checklist=[],
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    assert record.language == "en"
    detail = client.get(f"{CONTRACTS}/{record.id}", headers=headers).json()
    assert detail["language"] == "en"


# --- document processing -----------------------------------------------------

_UNLOCKED = RateLimitInfo(
    is_locked=False, attempts_remaining=9, lockout_expires_at=None
)


def test_document_upload_queues_processing_in_request_language(
    client: TestClient, normal_user_token_headers: dict[str, str]
) -> None:
    doc = MagicMock(
        id=uuid.uuid4(),
        original_filename="test.pdf",
        file_size_bytes=len(_PDF),
        page_count=1,
        document_type=DocumentType.UNKNOWN.value,
        status=DocumentStatus.UPLOADED.value,
        journey_step_id=None,
    )
    limits = "app.api.routes.documents.rate_limit_service"
    with (
        patch(f"{limits}.record_document_upload_burst", return_value=_UNLOCKED),
        patch(f"{limits}.record_document_upload_hourly", return_value=_UNLOCKED),
        patch(
            "app.api.routes.documents.document_service.save_upload",
            new=AsyncMock(return_value=doc),
        ),
        patch("app.tasks.document_tasks.process_document_task.delay") as delay,
    ):
        delay.return_value.id = "task-id"
        r = client.post(
            f"{DOCUMENTS}/upload",
            headers={**normal_user_token_headers, **_GERMAN},
            files={"file": ("test.pdf", io.BytesIO(_PDF), "application/pdf")},
        )

    assert r.status_code == 201
    delay.assert_called_once_with(str(doc.id), "de")


def test_document_task_forwards_language() -> None:
    from app.tasks.document_tasks import process_document_task

    with (
        patch("app.tasks.document_tasks.async_engine") as engine,
        patch(
            "app.tasks.document_tasks.document_service.process_document",
            new=AsyncMock(return_value=None),
        ) as process,
    ):
        engine.dispose = AsyncMock()
        process_document_task.apply(args=[str(uuid.uuid4()), "de"])
        process_document_task.apply(args=[str(uuid.uuid4())])

    assert [c.kwargs["language"] for c in process.await_args_list] == ["de", "en"]
