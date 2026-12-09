"""Tests for Contract Explainer API endpoints."""

import io
import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient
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
            "app.services.contract_service.analyze_kaufvertrag",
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
            "app.services.contract_service.analyze_kaufvertrag",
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


def test_analyze_contract_no_api_key(client: TestClient, db: Session) -> None:
    """Test that analysis succeeds (with no clauses) when Anthropic not configured."""
    headers, _ = _get_auth_headers(client, db)

    with (
        patch(
            "app.services.contract_service.analyze_kaufvertrag",
            new=AsyncMock(return_value=None),
        ),
        patch(
            "app.services.contract_service._extract_pages_from_bytes",
            return_value=[
                {"page_number": 1, "original_text": "", "translated_text": ""}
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
    assert data["clause_count"] == 0
    assert data["analyzed_clauses"] == []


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
            "app.services.contract_service.analyze_kaufvertrag",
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
            "app.services.contract_service.analyze_kaufvertrag",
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
            "app.services.contract_service.analyze_kaufvertrag",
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
            "app.services.contract_service.analyze_kaufvertrag",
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
        "app.services.contract_service.analyze_kaufvertrag",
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
        "app.services.contract_service.analyze_kaufvertrag",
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
        "app.services.contract_service.analyze_kaufvertrag",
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
        "app.services.contract_service.analyze_kaufvertrag",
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
        "app.services.contract_service.analyze_kaufvertrag",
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
