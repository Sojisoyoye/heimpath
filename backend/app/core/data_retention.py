"""Retention-window helpers shared by schemas and services (GDPR).

Kept in ``app.core`` so the schema layer does not import from services.
"""

from datetime import datetime, timedelta

from app.core.config import settings


def get_retention_days(retention_days: int | None = None) -> int:
    """Return the document retention window in days (override or setting)."""
    if retention_days is not None:
        return retention_days
    return settings.DOCUMENT_RETENTION_DAYS


def get_document_expiry(
    created_at: datetime, retention_days: int | None = None
) -> datetime:
    """Return when a document uploaded at ``created_at`` becomes due for deletion.

    The daily purge removes it within 24 hours after this moment.
    """
    return created_at + timedelta(days=get_retention_days(retention_days))
