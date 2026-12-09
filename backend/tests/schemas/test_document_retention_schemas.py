"""Tests for the GDPR retention fields on document schemas and config sync."""

import json
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

from app.core.config import Settings, settings
from app.schemas.document import DocumentDetailResponse, DocumentSummary

REPO_ROOT = Path(__file__).resolve().parents[3]
RETENTION_JSON = (
    REPO_ROOT / "frontend" / "src" / "common" / "constants" / "dataRetention.json"
)

CREATED = datetime(2026, 12, 1, 9, 30, tzinfo=timezone.utc)

_COMMON = {
    "id": uuid.uuid4(),
    "original_filename": "kaufvertrag.pdf",
    "file_size_bytes": 1024,
    "page_count": 3,
    "document_type": "kaufvertrag",
    "status": "completed",
    "created_at": CREATED,
}


def test_summary_exposes_expiry() -> None:
    summary = DocumentSummary(**_COMMON)
    expected = CREATED + timedelta(days=settings.DOCUMENT_RETENTION_DAYS)
    assert summary.expires_at == expected
    assert "expires_at" in summary.model_dump()


def test_detail_exposes_expiry() -> None:
    detail = DocumentDetailResponse(**_COMMON)
    expected = CREATED + timedelta(days=settings.DOCUMENT_RETENTION_DAYS)
    assert detail.model_dump(mode="json")["expires_at"] == expected.isoformat().replace(
        "+00:00", "Z"
    )


def test_frontend_retention_constant_matches_backend_default() -> None:
    """The upload notice copy must match the configured default retention window."""
    frontend_days = json.loads(RETENTION_JSON.read_text())["documentRetentionDays"]
    assert Settings.model_fields["DOCUMENT_RETENTION_DAYS"].default == frontend_days
