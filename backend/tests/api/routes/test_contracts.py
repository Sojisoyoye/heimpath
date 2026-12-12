"""Tests for Contract Explainer API endpoints."""

import io
import json
import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi.testclient import TestClient
from httpx import Response
from sqlmodel import Session

from app import crud
from app.core.config import settings
from app.core.legal import LEGAL_DISCLAIMER_TEXT
from app.models import UserCreate
from app.services.rate_limit_service import RateLimitInfo
from tests.utils.utils import random_email, random_lower_string

# Minimal PDF bytes (1-page PDF with no text content)
_MINIMAL_PDF = (
    b"%PDF-1.4\n"
    b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n"
    b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n"
    b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>\nendobj\n"
    b"xref\n0 4\n0000000000 65535 f\n"
    b"0000000009 00000 n\n0000000068 00000 n\n0000000125 00000 n\n"
    b"trailer\n<< /Size 4 /Root 1 0 R >>\n"
    b"startxref\n197\n%%EOF"
)

# Mocked analysis returned by analyze_kaufvertrag
_MOCK_ANALYSIS = {
    "summary": "A standard purchase contract for residential property.",
    "analyzed_clauses": [
        {
            "section_name": "Kaufgegenstand",
            "section_name_en": "Subject of Sale",
            "original_text": "Das Objekt wird wie besehen verkauft.",
            "plain_english_explanation": "The property is sold as-is.",
            "risk_level": "medium",
            "risk_reason": "No warranty provided.",
            "is_unusual": False,
            "unusual_terms": [],
            "page_number": 1,
        },
        {
            "section_name": "Kaufpreis",
            "section_name_en": "Purchase Price",
            "original_text": "EUR 500.000",
            "plain_english_explanation": "The purchase price is EUR 500,000.",
            "risk_level": "low",
            "risk_reason": "Standard pricing clause.",
            "is_unusual": False,
            "unusual_terms": [],
            "page_number": 1,
        },
        {
            "section_name": "Zahlung",
            "section_name_en": "Payment Terms",
            "original_text": "Zahlung innerhalb 30 Tagen.",
            "plain_english_explanation": "Payment due within 30 days.",
            "risk_level": "low",
            "risk_reason": "Standard payment terms.",
            "is_unusual": False,
            "unusual_terms": [],
            "page_number": 2,
        },
        {
            "section_name": "Gewährleistung",
            "section_name_en": "Warranty",
            "original_text": "Keine Gewährleistung.",
            "plain_english_explanation": "No warranty is given.",
            "risk_level": "high",
            "risk_reason": "All warranties excluded — buyer bears full risk.",
            "is_unusual": True,
            "unusual_terms": ["Gewährleistungsausschluss"],
            "page_number": 3,
        },
    ],
    "notary_checklist": [
        {
            "question": "Are there any encumbrances on the property?",
            "related_clause": "Grundbuch",
            "priority": "essential",
        }
    ],
    "overall_risk_assessment": "medium",
    "overall_risk_explanation": "The contract is largely standard but excludes all warranties.",
    "is_ai_generated": True,
}


def _get_auth_headers(client: TestClient, db: Session) -> tuple[dict, str]:
    """Create a user and return auth headers and user ID."""
    email = random_email()
    password = random_lower_string()
    user_in = UserCreate(email=email, password=password)
    user = crud.create_user(session=db, user_create=user_in)
    login_data = {"username": email, "password": password}
    r = client.post(f"{settings.API_V1_STR}/login/access-token", data=login_data)
    tokens = r.json()
    headers = {"Authorization": f"Bearer {tokens['access_token']}"}
    return headers, str(user.id)


# ---------------------------------------------------------------------------
# POST /contracts/analyze
# ---------------------------------------------------------------------------


def test_analyze_contract_success(client: TestClient, db: Session) -> None:
    """Test uploading a PDF returns 201 with analysis data."""
    headers, _ = _get_auth_headers(client, db)

    with (
        patch(
            "app.services.contract_service.request_kaufvertrag_analysis",
            new=AsyncMock(return_value=_MOCK_ANALYSIS),
        ),
        patch(
            "app.services.contract_service._extract_pages_from_bytes",
            return_value=[
                {"page_number": 1, "original_text": "Test", "translated_text": ""}
            ],
        ),
    ):
        r = client.post(
            f"{settings.API_V1_STR}/contracts/analyze",
            files={"file": ("test.pdf", io.BytesIO(_MINIMAL_PDF), "application/pdf")},
            headers=headers,
        )

    assert r.status_code == 201
    data = r.json()
    # The original filename (often personal data) is never stored (GDPR).
    assert data["filename"].startswith("Kaufvertrag analysis")
    assert "test.pdf" not in data["filename"]
    assert data["clause_count"] == 4
    assert data["overall_risk_assessment"] == "medium"
    assert "id" in data
    assert "created_at" in data


def test_analyze_contract_free_user_truncated(client: TestClient, db: Session) -> None:
    """Test that free users see only the first 3 clauses."""
    headers, _ = _get_auth_headers(client, db)

    with (
        patch(
            "app.services.contract_service.request_kaufvertrag_analysis",
            new=AsyncMock(return_value=_MOCK_ANALYSIS),
        ),
        patch(
            "app.services.contract_service._extract_pages_from_bytes",
            return_value=[
                {"page_number": 1, "original_text": "Test", "translated_text": ""}
            ],
        ),
    ):
        r = client.post(
            f"{settings.API_V1_STR}/contracts/analyze",
            files={"file": ("test.pdf", io.BytesIO(_MINIMAL_PDF), "application/pdf")},
            headers=headers,
        )

    assert r.status_code == 201
    data = r.json()
    # Free user sees 3 clauses (FREE_TIER_CLAUSE_LIMIT)
    assert len(data["analyzed_clauses"]) == 3
    assert data["is_truncated"] is True
    # No notary checklist for free users
    assert data["notary_checklist"] == []


def test_analyze_contract_unauthenticated(client: TestClient) -> None:
    """Test that unauthenticated requests return 401."""
    r = client.post(
        f"{settings.API_V1_STR}/contracts/analyze",
        files={"file": ("test.pdf", io.BytesIO(_MINIMAL_PDF), "application/pdf")},
    )
    assert r.status_code == 401


def test_analyze_contract_invalid_file_type(client: TestClient, db: Session) -> None:
    """Test that non-PDF files return 422."""
    headers, _ = _get_auth_headers(client, db)

    r = client.post(
        f"{settings.API_V1_STR}/contracts/analyze",
        files={
            "file": (
                "contract.docx",
                io.BytesIO(b"fake docx"),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
        headers=headers,
    )
    assert r.status_code == 400


def test_analyze_contract_fake_pdf_magic_bytes_returns_400(
    client: TestClient, db: Session
) -> None:
    """Fake PDF with .pdf filename but missing %PDF- magic bytes returns 400."""
    headers, _ = _get_auth_headers(client, db)

    r = client.post(
        f"{settings.API_V1_STR}/contracts/analyze",
        files={
            "file": (
                "contract.pdf",
                io.BytesIO(b"%PDF fake-not-real"),
                "application/pdf",
            )
        },
        headers=headers,
    )
    assert r.status_code == 400
    assert "valid PDF" in r.json()["detail"]


def test_analyze_contract_oversize_returns_413_with_bounded_read(
    client: TestClient, db: Session
) -> None:
    """Oversize contract PDF is rejected with 413 using a bounded read."""
    headers, _ = _get_auth_headers(client, db)
    read_sizes: list[int] = []
    from starlette.datastructures import UploadFile

    original_read = UploadFile.read

    async def spy_read(self: UploadFile, size: int = -1) -> bytes:
        read_sizes.append(size)
        return await original_read(self, size)

    oversize = b"%PDF-1.4\n" + b"x" * 2048
    with (
        patch("app.api.routes.contracts._MAX_FILE_SIZE", 1024),
        patch.object(UploadFile, "read", spy_read),
    ):
        r = client.post(
            f"{settings.API_V1_STR}/contracts/analyze",
            files={
                "file": (
                    "huge.pdf",
                    io.BytesIO(oversize),
                    "application/pdf",
                )
            },
            headers=headers,
        )
    assert r.status_code == 413
    assert "20 MB" in r.json()["detail"]
    assert read_sizes == [1025]


# ---------------------------------------------------------------------------
# Analysis failures: 503/422, nothing saved, no leaked provider text
# ---------------------------------------------------------------------------

_RELEASE_SLOT = "app.api.routes.contracts.rate_limit_service.release_contract_analysis"
_GET_CLIENT = "app.services.clause_analyzer_service._get_anthropic_client"


def _client_returning(text: str) -> MagicMock:
    client = MagicMock()
    message = MagicMock()
    message.content = [MagicMock(text=text)]
    client.messages.create.return_value = message
    return client


def _failing_client(error_text: str) -> MagicMock:
    client = MagicMock()
    client.messages.create.side_effect = RuntimeError(error_text)
    return client


def _saved_count(client: TestClient, headers: dict) -> int:
    r = client.get(f"{settings.API_V1_STR}/contracts/", headers=headers)
    assert r.status_code == 200
    return r.json()["total"]


def _post_text(client: TestClient, headers: dict) -> Response:
    return client.post(
        f"{settings.API_V1_STR}/contracts/analyze-text",
        json={"text": _SAMPLE_TEXT},
        headers=headers,
    )


def _post_pdf(client: TestClient, headers: dict, page_text: str = "Test") -> Response:
    with patch(
        "app.services.contract_service._extract_pages_from_bytes",
        return_value=[
            {"page_number": 1, "original_text": page_text, "translated_text": ""}
        ],
    ):
        return client.post(
            f"{settings.API_V1_STR}/contracts/analyze",
            files={"file": ("test.pdf", io.BytesIO(_MINIMAL_PDF), "application/pdf")},
            headers=headers,
        )


def test_analyze_text_without_llm_key_returns_503_and_saves_nothing(
    client: TestClient, db: Session
) -> None:
    """No API key configured: 503 with a plain message, no empty analysis stored."""
    headers, _ = _get_auth_headers(client, db)

    with (
        patch.object(settings, "LLM_API_KEY", None),
        patch("app.services.clause_analyzer_service._client", None),
        patch(_RELEASE_SLOT) as release,
    ):
        r = _post_text(client, headers)

    assert r.status_code == 503
    detail = r.json()["detail"]
    assert detail["code"] == "analysis_unavailable"
    assert "Nothing was saved" in detail["message"]
    assert _saved_count(client, headers) == 0
    # The provider was never reached, so the hourly slot is given back.
    release.assert_called_once()


def test_analyze_text_provider_error_returns_503_without_leaking_it(
    client: TestClient, db: Session
) -> None:
    """Provider exception: 503, nothing stored, provider error text not exposed."""
    headers, _ = _get_auth_headers(client, db)
    secret = "upstream said: invalid x-api-key sk-ant-123"

    with (
        patch(_GET_CLIENT, return_value=_failing_client(secret)),
        patch(_RELEASE_SLOT) as release,
    ):
        r = _post_text(client, headers)

    assert r.status_code == 503
    assert r.json()["detail"]["code"] == "analysis_unavailable"
    assert "sk-ant" not in r.text
    assert "x-api-key" not in r.text
    assert _saved_count(client, headers) == 0
    release.assert_called_once()


def test_analyze_pdf_provider_error_returns_503_and_saves_nothing(
    client: TestClient, db: Session
) -> None:
    """The upload path fails the same way as the paste path."""
    headers, _ = _get_auth_headers(client, db)

    with (
        patch(_GET_CLIENT, return_value=_failing_client("timeout")),
        patch(_RELEASE_SLOT) as release,
    ):
        r = _post_pdf(client, headers)

    assert r.status_code == 503
    assert r.json()["detail"]["code"] == "analysis_unavailable"
    assert _saved_count(client, headers) == 0
    release.assert_called_once()


def test_analyze_text_zero_clauses_returns_503_and_saves_nothing(
    client: TestClient, db: Session
) -> None:
    """A well-formed answer with no clauses is not saved as an empty analysis."""
    headers, _ = _get_auth_headers(client, db)
    empty = {**_MOCK_ANALYSIS, "analyzed_clauses": []}

    with (
        patch(_GET_CLIENT, return_value=_client_returning(json.dumps(empty))),
        patch(_RELEASE_SLOT) as release,
    ):
        r = _post_text(client, headers)

    assert r.status_code == 503
    detail = r.json()["detail"]
    assert detail["code"] == "analysis_empty"
    assert "Nothing was saved" in detail["message"]
    assert _saved_count(client, headers) == 0
    # The model did answer (a billed call), so the slot is kept: this stops
    # unlimited free retries with text that is not a contract.
    release.assert_not_called()


def test_analyze_text_unparseable_answer_returns_503_and_saves_nothing(
    client: TestClient, db: Session
) -> None:
    """An answer that is not valid JSON is treated like an empty analysis."""
    headers, _ = _get_auth_headers(client, db)

    with (
        patch(_GET_CLIENT, return_value=_client_returning("Sorry, I cannot")),
        patch(_RELEASE_SLOT) as release,
    ):
        r = _post_text(client, headers)

    assert r.status_code == 503
    assert r.json()["detail"]["code"] == "analysis_empty"
    assert _saved_count(client, headers) == 0
    release.assert_not_called()


def test_analyze_pdf_without_text_returns_422_and_saves_nothing(
    client: TestClient, db: Session
) -> None:
    """A PDF with no extractable text (a scan) is rejected, not saved empty."""
    headers, _ = _get_auth_headers(client, db)

    with (
        patch(_GET_CLIENT, return_value=MagicMock()),
        patch(_RELEASE_SLOT) as release,
    ):
        r = _post_pdf(client, headers, page_text="")

    assert r.status_code == 422
    detail = r.json()["detail"]
    assert detail["code"] == "no_text_found"
    assert "Nothing was saved" in detail["message"]
    assert _saved_count(client, headers) == 0
    release.assert_called_once()


def test_analyze_text_success_with_real_parser(client: TestClient, db: Session) -> None:
    """Happy path through the real parser: 201, analysis saved, slot kept."""
    headers, _ = _get_auth_headers(client, db)

    with (
        patch(_GET_CLIENT, return_value=_client_returning(json.dumps(_MOCK_ANALYSIS))),
        patch(_RELEASE_SLOT) as release,
    ):
        r = _post_text(client, headers)

    assert r.status_code == 201
    assert r.json()["clause_count"] == 4
    assert _saved_count(client, headers) == 1
    release.assert_not_called()


# ---------------------------------------------------------------------------
# GET /contracts/
# ---------------------------------------------------------------------------


def test_list_analyses_empty(client: TestClient, db: Session) -> None:
    """Test listing analyses returns empty list for new user."""
    headers, _ = _get_auth_headers(client, db)
    r = client.get(f"{settings.API_V1_STR}/contracts/", headers=headers)
    assert r.status_code == 200
    data = r.json()
    assert data["data"] == []
    assert data["total"] == 0


def test_list_analyses_unauthenticated(client: TestClient) -> None:
    """Test that listing analyses requires auth."""
    r = client.get(f"{settings.API_V1_STR}/contracts/")
    assert r.status_code == 401


# ---------------------------------------------------------------------------
# GET /contracts/{analysis_id}
# ---------------------------------------------------------------------------


def test_get_analysis_not_found(client: TestClient, db: Session) -> None:
    """Test fetching a non-existent analysis returns 404."""
    headers, _ = _get_auth_headers(client, db)
    r = client.get(
        f"{settings.API_V1_STR}/contracts/{uuid.uuid4()}",
        headers=headers,
    )
    assert r.status_code == 404


def test_get_analysis_not_owned(client: TestClient, db: Session) -> None:
    """Test that a user cannot access another user's analysis."""
    headers1, _ = _get_auth_headers(client, db)
    headers2, _ = _get_auth_headers(client, db)

    with (
        patch(
            "app.services.contract_service.request_kaufvertrag_analysis",
            new=AsyncMock(return_value=_MOCK_ANALYSIS),
        ),
        patch(
            "app.services.contract_service._extract_pages_from_bytes",
            return_value=[
                {"page_number": 1, "original_text": "Test", "translated_text": ""}
            ],
        ),
    ):
        r = client.post(
            f"{settings.API_V1_STR}/contracts/analyze",
            files={"file": ("test.pdf", io.BytesIO(_MINIMAL_PDF), "application/pdf")},
            headers=headers1,
        )

    analysis_id = r.json()["id"]

    # User 2 cannot see user 1's analysis
    r = client.get(
        f"{settings.API_V1_STR}/contracts/{analysis_id}",
        headers=headers2,
    )
    assert r.status_code == 404


def test_get_analysis_includes_legal_disclaimer(
    client: TestClient, db: Session
) -> None:
    """Test that the analysis JSON always carries the RDG/StBerG disclaimer."""
    headers, _ = _get_auth_headers(client, db)

    with (
        patch(
            "app.services.contract_service.request_kaufvertrag_analysis",
            new=AsyncMock(return_value=_MOCK_ANALYSIS),
        ),
        patch(
            "app.services.contract_service._extract_pages_from_bytes",
            return_value=[
                {"page_number": 1, "original_text": "Test", "translated_text": ""}
            ],
        ),
    ):
        r = client.post(
            f"{settings.API_V1_STR}/contracts/analyze",
            files={"file": ("test.pdf", io.BytesIO(_MINIMAL_PDF), "application/pdf")},
            headers=headers,
        )

    assert r.json()["disclaimer"] == LEGAL_DISCLAIMER_TEXT

    r = client.get(
        f"{settings.API_V1_STR}/contracts/{r.json()['id']}",
        headers=headers,
    )
    assert r.status_code == 200
    assert r.json()["disclaimer"] == LEGAL_DISCLAIMER_TEXT


# ---------------------------------------------------------------------------
# POST /contracts/{analysis_id}/share + GET /contracts/shared/{share_id}
# ---------------------------------------------------------------------------


def test_share_and_retrieve_analysis(client: TestClient, db: Session) -> None:
    """Test generating a share_id and retrieving via public endpoint."""
    headers, _ = _get_auth_headers(client, db)

    with (
        patch(
            "app.services.contract_service.request_kaufvertrag_analysis",
            new=AsyncMock(return_value=_MOCK_ANALYSIS),
        ),
        patch(
            "app.services.contract_service._extract_pages_from_bytes",
            return_value=[
                {"page_number": 1, "original_text": "Test", "translated_text": ""}
            ],
        ),
    ):
        r = client.post(
            f"{settings.API_V1_STR}/contracts/analyze",
            files={"file": ("test.pdf", io.BytesIO(_MINIMAL_PDF), "application/pdf")},
            headers=headers,
        )

    analysis_id = r.json()["id"]

    # Generate share link
    r = client.post(
        f"{settings.API_V1_STR}/contracts/{analysis_id}/share",
        headers=headers,
    )
    assert r.status_code == 200
    share_id = r.json()["share_id"]
    assert share_id is not None

    # Retrieve via public endpoint (no auth) — shared view is limited preview
    r = client.get(f"{settings.API_V1_STR}/contracts/shared/{share_id}")
    assert r.status_code == 200
    data = r.json()
    # Full clause count is preserved for display
    assert data["clause_count"] == 4
    # Preview shows at most 3 clauses (M4: shared content paywall)
    assert len(data["analyzed_clauses"]) <= 3
    assert data["is_truncated"] is True
    assert data["requires_subscription"] is True
    assert data["upgrade_cta"] is not None
    assert data["disclaimer"] == LEGAL_DISCLAIMER_TEXT


def test_shared_analysis_exposes_only_the_preview(
    client: TestClient, db: Session
) -> None:
    """The public share carries no owner data and no premium-only fields."""
    headers, user_id = _get_auth_headers(client, db)
    with patch(
        "app.services.contract_service.request_kaufvertrag_analysis",
        new=AsyncMock(return_value={**_MOCK_ANALYSIS, "purchase_price_euros": 500000}),
    ):
        r = client.post(
            f"{settings.API_V1_STR}/contracts/analyze-text",
            json={"text": "§ 1 Kaufgegenstand. Das Objekt wird wie besehen verkauft."},
            headers={**headers, "Accept-Language": "de"},
        )
    analysis_id = r.json()["id"]
    r = client.post(
        f"{settings.API_V1_STR}/contracts/{analysis_id}/share", headers=headers
    )
    share_id = r.json()["share_id"]

    r = client.get(f"{settings.API_V1_STR}/contracts/shared/{share_id}")

    assert r.status_code == 200
    data = r.json()
    assert set(data) == {
        "id",
        "filename",
        "share_id",
        "summary",
        "analyzed_clauses",
        "overall_risk_assessment",
        "clause_count",
        "is_truncated",
        "requires_subscription",
        "upgrade_cta",
        "language",
        "created_at",
        "disclaimer",
    }
    assert data["language"] == "de"
    assert data["filename"].startswith("Kaufvertragsanalyse")
    body = r.text
    assert user_id not in body
    assert "@" not in body


def test_get_shared_analysis_not_found(client: TestClient) -> None:
    """Test retrieving a non-existent shared analysis returns 404."""
    r = client.get(f"{settings.API_V1_STR}/contracts/shared/nonexistent12")
    assert r.status_code == 404


# ── M5: PDF magic-bytes validation ───────────────────────────────────────────


def test_analyze_contract_rejects_non_pdf_magic_bytes(
    client: TestClient, db: Session
) -> None:
    """HTML file renamed to .pdf must be rejected — magic bytes check."""
    headers, _ = _get_auth_headers(client, db)
    html_bytes = b"<html><body>not a pdf</body></html>"
    r = client.post(
        f"{settings.API_V1_STR}/contracts/analyze",
        files={"file": ("evil.pdf", io.BytesIO(html_bytes), "application/pdf")},
        headers=headers,
    )
    assert r.status_code == 400
    assert "valid PDF" in r.json()["detail"]


def test_analyze_contract_accepts_valid_pdf_regardless_of_content_type(
    client: TestClient, db: Session
) -> None:
    """Valid PDF bytes must be accepted even if Content-Type is not application/pdf."""
    headers, _ = _get_auth_headers(client, db)
    with (
        patch(
            "app.services.contract_service.request_kaufvertrag_analysis",
            new=AsyncMock(return_value=_MOCK_ANALYSIS),
        ),
        patch(
            "app.services.contract_service._extract_pages_from_bytes",
            return_value=[
                {"page_number": 1, "original_text": "Test", "translated_text": ""}
            ],
        ),
    ):
        r = client.post(
            f"{settings.API_V1_STR}/contracts/analyze",
            # content_type set to text/plain but extension is .pdf → should still pass
            files={"file": ("document.pdf", io.BytesIO(_MINIMAL_PDF), "text/plain")},
            headers=headers,
        )
    assert r.status_code == 201


# ── Rate limiting tests ────────────────────────────────────────────────────────

_LOCKED_RATE_LIMIT = RateLimitInfo(
    is_locked=True,
    attempts_remaining=0,
    lockout_expires_at=datetime.now(timezone.utc) + timedelta(seconds=3600),
)


def test_analyze_contract_returns_429_when_rate_limited(
    client: TestClient,
    normal_user_token_headers: dict[str, str],
) -> None:
    """Returns 429 with Retry-After when the contract analysis hourly limit is hit."""
    with patch(
        "app.api.routes.contracts.rate_limit_service.record_contract_analysis",
        return_value=_LOCKED_RATE_LIMIT,
    ):
        r = client.post(
            f"{settings.API_V1_STR}/contracts/analyze",
            headers=normal_user_token_headers,
            files={
                "file": ("contract.pdf", io.BytesIO(_MINIMAL_PDF), "application/pdf")
            },
        )
    assert r.status_code == 429
    assert "Retry-After" in r.headers
    assert int(r.headers["Retry-After"]) >= 1


# ---------------------------------------------------------------------------
# POST /contracts/analyze-text
# ---------------------------------------------------------------------------

_SAMPLE_TEXT = (
    "Kaufvertrag über die Immobilie Musterstraße 1, Berlin. Kaufpreis: EUR 500.000."
)


def test_analyze_contract_text_success(client: TestClient, db: Session) -> None:
    """Pasting text returns 201 with a full analysis."""
    headers, _ = _get_auth_headers(client, db)

    with patch(
        "app.services.contract_service.request_kaufvertrag_analysis",
        new=AsyncMock(return_value=_MOCK_ANALYSIS),
    ):
        r = client.post(
            f"{settings.API_V1_STR}/contracts/analyze-text",
            json={"text": _SAMPLE_TEXT},
            headers=headers,
        )

    assert r.status_code == 201
    data = r.json()
    assert data["filename"].startswith("Kaufvertrag analysis")
    assert data["clause_count"] == 4
    assert data["overall_risk_assessment"] == "medium"
    assert "id" in data


def test_analyze_contract_text_custom_filename_not_stored(
    client: TestClient, db: Session
) -> None:
    """A caller-supplied filename is ignored; a generic label is stored (GDPR)."""
    headers, _ = _get_auth_headers(client, db)

    with patch(
        "app.services.contract_service.request_kaufvertrag_analysis",
        new=AsyncMock(return_value=_MOCK_ANALYSIS),
    ):
        r = client.post(
            f"{settings.API_V1_STR}/contracts/analyze-text",
            json={"text": _SAMPLE_TEXT, "filename": "MyContract.txt"},
            headers=headers,
        )

    assert r.status_code == 201
    assert "MyContract" not in r.json()["filename"]
    assert r.json()["filename"].startswith("Kaufvertrag analysis")


def test_analyze_contract_text_free_user_truncated(
    client: TestClient, db: Session
) -> None:
    """Free users see only the first 3 clauses from pasted text analysis."""
    headers, _ = _get_auth_headers(client, db)

    with patch(
        "app.services.contract_service.request_kaufvertrag_analysis",
        new=AsyncMock(return_value=_MOCK_ANALYSIS),
    ):
        r = client.post(
            f"{settings.API_V1_STR}/contracts/analyze-text",
            json={"text": _SAMPLE_TEXT},
            headers=headers,
        )

    assert r.status_code == 201
    data = r.json()
    assert len(data["analyzed_clauses"]) == 3
    assert data["is_truncated"] is True
    assert data["notary_checklist"] == []


def test_analyze_contract_text_unauthenticated(client: TestClient) -> None:
    """Unauthenticated requests to analyze-text return 401."""
    r = client.post(
        f"{settings.API_V1_STR}/contracts/analyze-text",
        json={"text": _SAMPLE_TEXT},
    )
    assert r.status_code == 401


def test_analyze_contract_text_empty_body_returns_400(
    client: TestClient, db: Session
) -> None:
    """Empty or whitespace-only text returns 400 without consuming a rate-limit slot."""
    headers, _ = _get_auth_headers(client, db)

    with patch(
        "app.api.routes.contracts.rate_limit_service.record_contract_analysis"
    ) as mock_rl:
        r = client.post(
            f"{settings.API_V1_STR}/contracts/analyze-text",
            json={"text": "   "},
            headers=headers,
        )
        mock_rl.assert_not_called()

    assert r.status_code == 400
    assert "empty" in r.json()["detail"].lower()


def test_analyze_contract_text_too_long_returns_413(
    client: TestClient, db: Session
) -> None:
    """Text exceeding 500,000 characters returns 413 without hitting Claude."""
    headers, _ = _get_auth_headers(client, db)
    huge_text = "A" * 500_001

    with patch(
        "app.services.contract_service.request_kaufvertrag_analysis",
        new=AsyncMock(return_value=_MOCK_ANALYSIS),
    ) as mock_ai:
        r = client.post(
            f"{settings.API_V1_STR}/contracts/analyze-text",
            json={"text": huge_text},
            headers=headers,
        )
        mock_ai.assert_not_called()

    assert r.status_code == 413


def test_analyze_contract_text_filename_too_long_returns_422(
    client: TestClient, db: Session
) -> None:
    """Filename longer than 255 chars is rejected by Pydantic before hitting the DB."""
    headers, _ = _get_auth_headers(client, db)

    r = client.post(
        f"{settings.API_V1_STR}/contracts/analyze-text",
        json={"text": _SAMPLE_TEXT, "filename": "X" * 256},
        headers=headers,
    )
    assert r.status_code == 422


def test_analyze_contract_text_returns_429_when_rate_limited(
    client: TestClient,
    normal_user_token_headers: dict[str, str],
) -> None:
    """Returns 429 with Retry-After when the hourly limit is hit for pasted text."""
    with patch(
        "app.api.routes.contracts.rate_limit_service.record_contract_analysis",
        return_value=_LOCKED_RATE_LIMIT,
    ):
        r = client.post(
            f"{settings.API_V1_STR}/contracts/analyze-text",
            json={"text": _SAMPLE_TEXT},
            headers=normal_user_token_headers,
        )
    assert r.status_code == 429
    assert "Retry-After" in r.headers


# ---------------------------------------------------------------------------
# DELETE /contracts/{analysis_id} + retention expiry (GDPR)
# ---------------------------------------------------------------------------


def _create_analysis(client: TestClient, headers: dict) -> dict:
    with patch(
        "app.services.contract_service.request_kaufvertrag_analysis",
        new=AsyncMock(return_value=_MOCK_ANALYSIS),
    ):
        r = client.post(
            f"{settings.API_V1_STR}/contracts/analyze-text",
            json={"text": _SAMPLE_TEXT},
            headers=headers,
        )
    assert r.status_code == 201
    return r.json()


def test_analysis_response_includes_expiry(client: TestClient, db: Session) -> None:
    """expires_at = created_at + retention window, on detail and list."""
    headers, _ = _get_auth_headers(client, db)
    data = _create_analysis(client, headers)

    created = datetime.fromisoformat(data["created_at"].replace("Z", "+00:00"))
    expires = datetime.fromisoformat(data["expires_at"].replace("Z", "+00:00"))
    assert expires - created == timedelta(days=settings.DOCUMENT_RETENTION_DAYS)

    r = client.get(f"{settings.API_V1_STR}/contracts/", headers=headers)
    assert r.status_code == 200
    assert r.json()["data"][0]["expires_at"] == data["expires_at"]


def test_delete_analysis_success(client: TestClient, db: Session) -> None:
    """Owner can delete; analysis and its share link are gone afterwards."""
    headers, _ = _get_auth_headers(client, db)
    analysis_id = _create_analysis(client, headers)["id"]
    share_id = client.post(
        f"{settings.API_V1_STR}/contracts/{analysis_id}/share", headers=headers
    ).json()["share_id"]

    r = client.delete(f"{settings.API_V1_STR}/contracts/{analysis_id}", headers=headers)
    assert r.status_code == 204

    r = client.get(f"{settings.API_V1_STR}/contracts/{analysis_id}", headers=headers)
    assert r.status_code == 404
    r = client.get(f"{settings.API_V1_STR}/contracts/shared/{share_id}")
    assert r.status_code == 404


def test_delete_analysis_not_owned_returns_404(client: TestClient, db: Session) -> None:
    """Another user cannot delete (or learn about) someone else's analysis."""
    owner_headers, _ = _get_auth_headers(client, db)
    other_headers, _ = _get_auth_headers(client, db)
    analysis_id = _create_analysis(client, owner_headers)["id"]

    r = client.delete(
        f"{settings.API_V1_STR}/contracts/{analysis_id}", headers=other_headers
    )
    assert r.status_code == 404

    r = client.get(
        f"{settings.API_V1_STR}/contracts/{analysis_id}", headers=owner_headers
    )
    assert r.status_code == 200


def test_delete_analysis_unknown_returns_404(client: TestClient, db: Session) -> None:
    headers, _ = _get_auth_headers(client, db)
    r = client.delete(
        f"{settings.API_V1_STR}/contracts/{uuid.uuid4()}", headers=headers
    )
    assert r.status_code == 404


def test_delete_analysis_unauthenticated(client: TestClient) -> None:
    r = client.delete(f"{settings.API_V1_STR}/contracts/{uuid.uuid4()}")
    assert r.status_code == 401
