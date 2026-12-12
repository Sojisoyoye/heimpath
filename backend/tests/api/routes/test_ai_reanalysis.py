"""Re-run a saved AI analysis in the reader's language (task #323).

POST /contracts/{id}/reanalyze and POST /documents/{id}/reanalyze write a
saved analysis again in the request language and replace it. The AI
provider is always mocked: either the Claude client (so the real prompt and
parsing run) or the analyzer functions.
"""

import copy
import json
import uuid
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi.testclient import TestClient
from sqlmodel import Session

from app.core.config import settings
from app.models.contract import ContractAnalysis
from app.models.document import (
    Document,
    DocumentStatus,
    DocumentTranslation,
    DocumentType,
)
from app.services.clause_analyzer_service import ClauseAnalysisUnavailableError
from app.services.rate_limit_service import RateLimitInfo
from tests.api.routes.test_contracts import _MOCK_ANALYSIS
from tests.api.routes.test_document_analyses import (  # noqa: F401 (fixture)
    _KAUFVERTRAG_ANALYSIS,
    _unpooled_async_db,
    _user_headers,
)

CONTRACTS = f"{settings.API_V1_STR}/contracts"
DOCUMENTS = f"{settings.API_V1_STR}/documents"
_GERMAN = {"Accept-Language": "de-DE,de;q=0.9"}
_ENGLISH = {"Accept-Language": "en"}

_UNLOCKED = RateLimitInfo(
    is_locked=False, attempts_remaining=3, lockout_expires_at=None
)
_LOCKED = RateLimitInfo(
    is_locked=True,
    attempts_remaining=0,
    lockout_expires_at=datetime.now(timezone.utc),
)

_CONTRACT_LIMIT = "app.api.routes.contracts.rate_limit_service.record_contract_analysis"
_CONTRACT_RELEASE = (
    "app.api.routes.contracts.rate_limit_service.release_contract_analysis"
)
_UPLOAD_LIMITS = "app.api.routes.documents.rate_limit_service"
_CLAUDE_CLIENT = "app.services.clause_analyzer_service._get_anthropic_client"

# The German prose Claude returns for _MOCK_ANALYSIS (4 clauses, 1 question).
_GERMAN_REWRITE = {
    "summary": "Ein üblicher Kaufvertrag über eine Wohnimmobilie.",
    "overall_risk_explanation": "Weitgehend üblich, schließt aber jede Gewährleistung aus.",
    "analyzed_clauses": [
        {
            "section_name_en": "Kaufgegenstand",
            "plain_english_explanation": "Die Immobilie wird wie besichtigt verkauft.",
            "risk_reason": "Es gibt keine Gewährleistung.",
        },
        {
            "section_name_en": "Kaufpreis",
            "plain_english_explanation": "Der Kaufpreis beträgt 500.000 EUR.",
            "risk_reason": "Übliche Preisklausel.",
        },
        {
            "section_name_en": "Zahlung",
            "plain_english_explanation": "Die Zahlung ist innerhalb von 30 Tagen fällig.",
            "risk_reason": "Übliche Zahlungsbedingungen.",
        },
        {
            "section_name_en": "Gewährleistung",
            "plain_english_explanation": "Es wird keine Gewährleistung übernommen.",
            "risk_reason": "Sie tragen das volle Risiko verdeckter Mängel.",
        },
    ],
    "notary_checklist": [
        {
            "question": "Gibt es Belastungen im Grundbuch?",
            "related_clause": "Grundbuch",
        }
    ],
}


def _claude_answering(payload: object) -> MagicMock:
    """A mocked Claude client whose message text is ``payload`` as JSON."""
    client = MagicMock()
    client.messages.create.return_value = MagicMock(
        content=[MagicMock(text=json.dumps(payload, ensure_ascii=False))]
    )
    return client


def _english_contract(db: Session, user_id: str) -> ContractAnalysis:
    """A saved English analysis, as written before the reader switched."""
    data = copy.deepcopy(_MOCK_ANALYSIS)
    record = ContractAnalysis(
        user_id=uuid.UUID(user_id),
        filename="Kaufvertrag analysis – 2026-12-01",
        summary=data["summary"],
        analyzed_clauses=data["analyzed_clauses"],
        notary_checklist=data["notary_checklist"],
        overall_risk_assessment=data["overall_risk_assessment"],
        overall_risk_explanation=data["overall_risk_explanation"],
        purchase_price=500000.0,
        language="en",
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


def _reload_contract(db: Session, record_id: uuid.UUID) -> ContractAnalysis:
    db.expire_all()
    record = db.get(ContractAnalysis, record_id)
    assert record is not None
    return record


# --- contracts ---------------------------------------------------------------


def test_contract_reanalyze_writes_german_and_keeps_the_facts(
    client: TestClient, db: Session
) -> None:
    headers, user_id = _user_headers(client, db)
    record = _english_contract(db, user_id)
    claude = _claude_answering(_GERMAN_REWRITE)

    with (
        patch(_CLAUDE_CLIENT, return_value=claude),
        patch(_CONTRACT_LIMIT, return_value=_UNLOCKED) as limit,
    ):
        r = client.post(
            f"{CONTRACTS}/{record.id}/reanalyze", headers={**headers, **_GERMAN}
        )

    assert r.status_code == 200
    data = r.json()
    assert data["language"] == "de"
    assert data["summary"] == _GERMAN_REWRITE["summary"]
    assert (
        data["filename"]
        == "Kaufvertragsanalyse – " + record.created_at.date().isoformat()
    )
    first = data["analyzed_clauses"][0]
    assert first["plain_english_explanation"] == (
        "Die Immobilie wird wie besichtigt verkauft."
    )
    # Facts stay as analysed: quotes, risk levels, section names, price.
    assert first["original_text"] == "Das Objekt wird wie besehen verkauft."
    assert first["section_name"] == "Kaufgegenstand"
    assert data["purchase_price"] == 500000.0
    assert data["overall_risk_assessment"] == "medium"
    limit.assert_called_once()

    # The prompt asks for German and carries the saved analysis.
    kwargs = claude.messages.create.call_args.kwargs
    assert "write every user-facing text value in German" in kwargs["system"]
    assert "Das Objekt wird wie besehen verkauft." in kwargs["messages"][0]["content"]

    saved = _reload_contract(db, record.id)
    assert saved.language == "de"
    assert saved.summary == _GERMAN_REWRITE["summary"]
    assert [c["risk_level"] for c in saved.analyzed_clauses] == [
        c["risk_level"] for c in _MOCK_ANALYSIS["analyzed_clauses"]
    ]
    assert saved.analyzed_clauses[3]["unusual_terms"] == ["Gewährleistungsausschluss"]
    assert saved.notary_checklist[0]["question"] == "Gibt es Belastungen im Grundbuch?"
    assert saved.notary_checklist[0]["priority"] == "essential"


def test_contract_reanalyze_back_to_english(client: TestClient, db: Session) -> None:
    headers, user_id = _user_headers(client, db)
    record = _english_contract(db, user_id)
    record.language = "de"
    db.add(record)
    db.commit()
    english = {
        **_GERMAN_REWRITE,
        "summary": "A standard purchase contract, explained again.",
    }

    with (
        patch(_CLAUDE_CLIENT, return_value=_claude_answering(english)) as client_mock,
        patch(_CONTRACT_LIMIT, return_value=_UNLOCKED),
    ):
        r = client.post(
            f"{CONTRACTS}/{record.id}/reanalyze", headers={**headers, **_ENGLISH}
        )

    assert r.status_code == 200
    assert r.json()["language"] == "en"
    assert r.json()["summary"] == "A standard purchase contract, explained again."
    assert r.json()["filename"].startswith("Kaufvertrag analysis – ")
    system = client_mock.return_value.messages.create.call_args.kwargs["system"]
    assert "write every user-facing text value in English" in system


def test_contract_reanalyze_same_language_is_a_no_op(
    client: TestClient, db: Session
) -> None:
    headers, user_id = _user_headers(client, db)
    record = _english_contract(db, user_id)

    with (
        patch(_CLAUDE_CLIENT) as client_mock,
        patch(_CONTRACT_LIMIT) as limit,
    ):
        r = client.post(
            f"{CONTRACTS}/{record.id}/reanalyze", headers={**headers, **_ENGLISH}
        )

    assert r.status_code == 200
    assert r.json()["language"] == "en"
    assert r.json()["summary"] == _MOCK_ANALYSIS["summary"]
    client_mock.assert_not_called()
    limit.assert_not_called()


def test_contract_reanalyze_other_users_analysis_is_404(
    client: TestClient, db: Session
) -> None:
    _, owner_id = _user_headers(client, db)
    other_headers, _ = _user_headers(client, db)
    record = _english_contract(db, owner_id)

    with patch(_CLAUDE_CLIENT) as client_mock, patch(_CONTRACT_LIMIT) as limit:
        r = client.post(
            f"{CONTRACTS}/{record.id}/reanalyze",
            headers={**other_headers, **_GERMAN},
        )

    assert r.status_code == 404
    client_mock.assert_not_called()
    limit.assert_not_called()
    assert _reload_contract(db, record.id).language == "en"


def test_contract_reanalyze_requires_login(client: TestClient, db: Session) -> None:
    _, owner_id = _user_headers(client, db)
    record = _english_contract(db, owner_id)
    client.cookies.clear()  # logging in set the session cookies
    r = client.post(f"{CONTRACTS}/{record.id}/reanalyze", headers=_GERMAN)
    assert r.status_code == 401


def test_contract_reanalyze_counts_against_the_hourly_limit(
    client: TestClient, db: Session
) -> None:
    headers, user_id = _user_headers(client, db)
    record = _english_contract(db, user_id)

    with (
        patch(_CLAUDE_CLIENT) as client_mock,
        patch(_CONTRACT_LIMIT, return_value=_LOCKED),
    ):
        r = client.post(
            f"{CONTRACTS}/{record.id}/reanalyze", headers={**headers, **_GERMAN}
        )

    assert r.status_code == 429
    assert "Retry-After" in r.headers
    client_mock.assert_not_called()
    assert _reload_contract(db, record.id).language == "en"


def test_contract_reanalyze_provider_error_keeps_the_analysis(
    client: TestClient, db: Session
) -> None:
    headers, user_id = _user_headers(client, db)
    record = _english_contract(db, user_id)
    claude = MagicMock()
    claude.messages.create.side_effect = RuntimeError("provider down")

    with (
        patch(_CLAUDE_CLIENT, return_value=claude),
        patch(_CONTRACT_LIMIT, return_value=_UNLOCKED),
        patch(_CONTRACT_RELEASE) as release,
    ):
        r = client.post(
            f"{CONTRACTS}/{record.id}/reanalyze", headers={**headers, **_GERMAN}
        )

    assert r.status_code == 503
    assert r.json()["detail"]["code"] == "analysis_unavailable"
    release.assert_called_once()  # the AI never answered: slot given back
    saved = _reload_contract(db, record.id)
    assert saved.language == "en"
    assert saved.summary == _MOCK_ANALYSIS["summary"]


def test_contract_reanalyze_mismatched_answer_keeps_the_analysis(
    client: TestClient, db: Session
) -> None:
    """An answer that drops a clause must not replace the saved analysis."""
    headers, user_id = _user_headers(client, db)
    record = _english_contract(db, user_id)
    short = {
        **_GERMAN_REWRITE,
        "analyzed_clauses": _GERMAN_REWRITE["analyzed_clauses"][:2],
    }

    with (
        patch(_CLAUDE_CLIENT, return_value=_claude_answering(short)),
        patch(_CONTRACT_LIMIT, return_value=_UNLOCKED),
        patch(_CONTRACT_RELEASE) as release,
    ):
        r = client.post(
            f"{CONTRACTS}/{record.id}/reanalyze", headers={**headers, **_GERMAN}
        )

    assert r.status_code == 503
    assert r.json()["detail"]["code"] == "analysis_empty"
    release.assert_not_called()  # the call was billed: the slot is kept
    assert _reload_contract(db, record.id).language == "en"


# --- documents ---------------------------------------------------------------

_CLAUSES = [
    {
        "clause_type": "warranty_exclusion",
        "original_text": "Gewährleistung wird ausgeschlossen",
        "translated_text": "Warranty is excluded",
        "page_number": 1,
        "risk_level": "high",
        "risk_reason": "The buyer bears the risk of hidden defects.",
        "confidence_level": "high",
        "confidence_score": 92,
    }
]

_RISK_WARNINGS = [
    {
        "original_term": "Grundbuch",
        "translated_term": "land register",
        "risk_level": "high",
        "explanation": "Official property register. Critical for ownership verification.",
        "page_number": 1,
    }
]

_ENGLISH_KAUFVERTRAG = {
    **_KAUFVERTRAG_ANALYSIS,
    "summary": "A standard purchase contract for a flat.",
}

_PAGES = [
    {
        "page_number": 1,
        "original_text": "Kaufvertrag. Die Gewährleistung wird ausgeschlossen.",
        "translated_text": "Purchase contract. Warranty is excluded.",
    }
]


def _english_document(
    db: Session, user_id: str, page_count: int = 1, **fields: object
) -> Document:
    """A processed Kaufvertrag whose analyses were written in English."""
    document = Document(
        user_id=uuid.UUID(user_id),
        original_filename="vertrag.pdf",
        stored_filename=f"{uuid.uuid4()}.pdf",
        file_path="/tmp/does-not-exist.pdf",
        file_size_bytes=1024,
        page_count=page_count,
        document_type=DocumentType.KAUFVERTRAG.value,
        status=fields.pop("status", DocumentStatus.COMPLETED.value),
    )
    db.add(document)
    db.flush()
    db.add(
        DocumentTranslation(
            document_id=document.id,
            source_language="de",
            target_language="en",
            language="en",
            translated_pages=copy.deepcopy(_PAGES),
            clauses_detected=copy.deepcopy(_CLAUSES),
            risk_warnings=copy.deepcopy(_RISK_WARNINGS),
            kaufvertrag_analysis=copy.deepcopy(_ENGLISH_KAUFVERTRAG),
            processing_completed_at=datetime.now(timezone.utc),
        )
    )
    db.commit()
    db.refresh(document)
    return document


def _reload_translation(db: Session, document_id: uuid.UUID) -> DocumentTranslation:
    db.expire_all()
    document = db.get(Document, document_id)
    assert document is not None and document.translation is not None
    return document.translation


@contextmanager
def _upload_limits(info: RateLimitInfo = _UNLOCKED) -> Iterator[MagicMock]:
    with (
        patch(f"{_UPLOAD_LIMITS}.record_document_upload_burst", return_value=info),
        patch(
            f"{_UPLOAD_LIMITS}.record_document_upload_hourly", return_value=info
        ) as hourly,
    ):
        yield hourly


def _german_clause_risks(clauses: list[dict], language: str) -> list[dict]:
    assert language == "de"
    assert all("risk_reason" not in c for c in clauses)  # old text dropped
    return [
        {
            **c,
            "risk_reason": "Sie tragen das Risiko verdeckter Mängel.",
            "confidence_level": "high",
            "confidence_score": 90,
        }
        for c in clauses
    ]


def test_document_reanalyze_writes_german_analyses(
    client: TestClient, db: Session
) -> None:
    headers, user_id = _user_headers(client, db)
    document = _english_document(db, user_id)
    kaufvertrag = AsyncMock(return_value=_KAUFVERTRAG_ANALYSIS)
    risks = AsyncMock(side_effect=_german_clause_risks)

    with (
        _upload_limits() as hourly,
        patch("app.services.document_service.request_clause_risks", new=risks),
        patch(
            "app.services.document_service.request_kaufvertrag_analysis",
            new=kaufvertrag,
        ),
    ):
        r = client.post(
            f"{DOCUMENTS}/{document.id}/reanalyze", headers={**headers, **_GERMAN}
        )

    assert r.status_code == 200
    translation = r.json()["translation"]
    assert translation["language"] == "de"
    assert (
        translation["kaufvertrag_analysis"]["summary"]
        == (_KAUFVERTRAG_ANALYSIS["summary"])
    )
    assert translation["clauses_detected"][0]["risk_reason"] == (
        "Sie tragen das Risiko verdeckter Mängel."
    )
    # The page translation is kept as it was (German -> English).
    assert translation["translated_pages"] == _PAGES
    assert kaufvertrag.await_args.args == (_PAGES, "de")
    hourly.assert_called_once()

    saved = _reload_translation(db, document.id)
    assert saved.language == "de"
    assert saved.kaufvertrag_analysis["summary"] == _KAUFVERTRAG_ANALYSIS["summary"]
    assert saved.target_language == "en"


def test_document_reanalyze_with_mocked_claude_asks_for_german(
    client: TestClient, db: Session
) -> None:
    """End to end through the analyzers, with only the Claude client mocked."""
    headers, user_id = _user_headers(client, db)
    document = _english_document(db, user_id)
    risk_client = _claude_answering(
        [
            {
                "risk_level": "high",
                "risk_reason": "Sie tragen das Risiko verdeckter Mängel.",
                "confidence_level": "high",
                "confidence_score": 90,
            }
        ]
    )
    analysis_client = _claude_answering(_KAUFVERTRAG_ANALYSIS)

    with (
        _upload_limits(),
        patch(
            "app.services.clause_risk_analyzer_service._get_anthropic_client",
            return_value=risk_client,
        ),
        patch(_CLAUDE_CLIENT, return_value=analysis_client),
    ):
        r = client.post(
            f"{DOCUMENTS}/{document.id}/reanalyze", headers={**headers, **_GERMAN}
        )

    assert r.status_code == 200
    clause = r.json()["translation"]["clauses_detected"][0]
    assert clause["risk_reason"] == "Sie tragen das Risiko verdeckter Mängel."
    for mock in (risk_client, analysis_client):
        system = mock.messages.create.call_args.kwargs["system"]
        assert "write every user-facing text value in German" in system


def test_document_reanalyze_same_language_is_a_no_op(
    client: TestClient, db: Session
) -> None:
    headers, user_id = _user_headers(client, db)
    document = _english_document(db, user_id)

    with (
        _upload_limits() as hourly,
        patch("app.services.document_service.request_clause_risks") as risks,
    ):
        r = client.post(
            f"{DOCUMENTS}/{document.id}/reanalyze", headers={**headers, **_ENGLISH}
        )

    assert r.status_code == 200
    assert r.json()["translation"]["language"] == "en"
    risks.assert_not_called()
    hourly.assert_not_called()


def test_document_reanalyze_other_users_document_is_404(
    client: TestClient, db: Session
) -> None:
    _, owner_id = _user_headers(client, db)
    other_headers, _ = _user_headers(client, db)
    document = _english_document(db, owner_id)

    with _upload_limits() as hourly:
        r = client.post(
            f"{DOCUMENTS}/{document.id}/reanalyze",
            headers={**other_headers, **_GERMAN},
        )

    assert r.status_code == 404
    hourly.assert_not_called()
    assert _reload_translation(db, document.id).language == "en"


def test_document_reanalyze_unprocessed_document_is_409(
    client: TestClient, db: Session
) -> None:
    headers, user_id = _user_headers(client, db)
    document = _english_document(db, user_id, status=DocumentStatus.PROCESSING.value)

    r = client.post(
        f"{DOCUMENTS}/{document.id}/reanalyze", headers={**headers, **_GERMAN}
    )

    assert r.status_code == 409


def test_document_reanalyze_counts_against_the_upload_limit(
    client: TestClient, db: Session
) -> None:
    headers, user_id = _user_headers(client, db)
    document = _english_document(db, user_id)

    with (
        _upload_limits(_LOCKED),
        patch("app.services.document_service.request_clause_risks") as risks,
    ):
        r = client.post(
            f"{DOCUMENTS}/{document.id}/reanalyze", headers={**headers, **_GERMAN}
        )

    assert r.status_code == 429
    risks.assert_not_called()


def test_document_reanalyze_respects_the_free_page_limit(
    client: TestClient, db: Session
) -> None:
    """A long document uploaded with a pass is not analysed again without one."""
    headers, user_id = _user_headers(client, db)
    document = _english_document(db, user_id, page_count=settings.MAX_PAGES_FREE + 1)

    with (
        _upload_limits() as hourly,
        patch("app.services.document_service.request_clause_risks") as risks,
    ):
        r = client.post(
            f"{DOCUMENTS}/{document.id}/reanalyze", headers={**headers, **_GERMAN}
        )

    assert r.status_code == 403
    risks.assert_not_called()
    hourly.assert_not_called()


def test_document_reanalyze_failure_keeps_every_analysis(
    client: TestClient, db: Session
) -> None:
    """All or nothing: a failed step leaves the English result untouched."""
    headers, user_id = _user_headers(client, db)
    document = _english_document(db, user_id)

    with (
        _upload_limits(),
        patch(
            "app.services.document_service.request_clause_risks",
            new=AsyncMock(side_effect=_german_clause_risks),
        ),
        patch(
            "app.services.document_service.request_kaufvertrag_analysis",
            new=AsyncMock(side_effect=ClauseAnalysisUnavailableError("down")),
        ),
    ):
        r = client.post(
            f"{DOCUMENTS}/{document.id}/reanalyze", headers={**headers, **_GERMAN}
        )

    assert r.status_code == 503
    assert r.json()["detail"]["code"] == "analysis_unavailable"
    saved = _reload_translation(db, document.id)
    assert saved.language == "en"
    assert saved.clauses_detected == _CLAUSES
    assert saved.kaufvertrag_analysis == _ENGLISH_KAUFVERTRAG


def test_document_reanalyze_without_llm_is_503(client: TestClient, db: Session) -> None:
    """No heuristic fallback when a saved AI result is to be replaced."""
    headers, user_id = _user_headers(client, db)
    document = _english_document(db, user_id)

    with (
        _upload_limits(),
        patch(
            "app.services.clause_risk_analyzer_service._get_anthropic_client",
            return_value=None,
        ),
    ):
        r = client.post(
            f"{DOCUMENTS}/{document.id}/reanalyze", headers={**headers, **_GERMAN}
        )

    assert r.status_code == 503
    assert _reload_translation(db, document.id).clauses_detected == _CLAUSES


# --- rule-based risk notes in the reader's language --------------------------


def test_risk_warning_explanations_follow_the_reader(
    client: TestClient, db: Session
) -> None:
    headers, user_id = _user_headers(client, db)
    document = _english_document(db, user_id)

    german = client.get(f"{DOCUMENTS}/{document.id}", headers={**headers, **_GERMAN})
    english = client.get(f"{DOCUMENTS}/{document.id}", headers={**headers, **_ENGLISH})
    translation = client.get(
        f"{DOCUMENTS}/{document.id}/translation", headers={**headers, **_GERMAN}
    )

    german_warning = german.json()["translation"]["risk_warnings"][0]
    assert german_warning["explanation"] == (
        "Amtliches Register der Grundstücke. Entscheidend, um die "
        "Eigentumsverhältnisse zu prüfen."
    )
    assert german_warning["original_term"] == "Grundbuch"
    assert english.json()["translation"]["risk_warnings"] == _RISK_WARNINGS
    assert translation.json()["risk_warnings"][0] == german_warning
    # Read-time only: the saved row keeps the English text.
    assert _reload_translation(db, document.id).risk_warnings == _RISK_WARNINGS
