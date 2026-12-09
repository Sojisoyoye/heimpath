"""Automatic deletion of uploaded documents after the retention window (GDPR).

Uploaded contracts contain personal data of buyers and sellers. Documents are
deleted ``settings.DOCUMENT_RETENTION_DAYS`` after upload: first the stored
file, then the database row (the translation is removed with it via the
ORM ``delete-orphan`` cascade and the ``ON DELETE CASCADE`` foreign key).

Only counts are logged — never file paths, filenames or document content.
"""

import asyncio
import logging
import os
from collections.abc import Sequence
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.document import Document

logger = logging.getLogger(__name__)

DEFAULT_BATCH_SIZE = 200


def get_document_expiry(
    created_at: datetime, retention_days: int | None = None
) -> datetime:
    """Return when a document uploaded at ``created_at`` is automatically deleted."""
    days = (
        retention_days
        if retention_days is not None
        else settings.DOCUMENT_RETENTION_DAYS
    )
    return created_at + timedelta(days=days)


def _remove_stored_file(file_path: str | None) -> bool:
    """Delete a stored upload. Returns False only if the file still exists."""
    if not file_path:
        return True
    try:
        os.remove(file_path)
    except FileNotFoundError:
        return True
    except OSError:
        return False
    return True


async def _purge_batch(session: AsyncSession, documents: Sequence[Document]) -> int:
    """Delete files then rows for one batch. Returns the number of rows deleted."""
    deleted = 0
    for document in documents:
        if not await asyncio.to_thread(_remove_stored_file, document.file_path):
            continue
        await session.delete(document)
        deleted += 1
    await session.commit()
    return deleted


async def purge_expired_documents(
    session: AsyncSession,
    retention_days: int | None = None,
    now: datetime | None = None,
    batch_size: int = DEFAULT_BATCH_SIZE,
) -> int:
    """Delete every document uploaded before the retention cutoff.

    Files are removed before rows, so a crash mid-run leaves at worst a row
    pointing at a missing file, which the next run cleans up. A document
    whose file cannot be removed keeps its row and is retried next run.

    Args:
        session: Async database session.
        retention_days: Override for ``settings.DOCUMENT_RETENTION_DAYS``.
        now: Override for the current time (tests).
        batch_size: Rows loaded per iteration, to bound memory use.

    Returns:
        Number of documents deleted.
    """
    current = now or datetime.now(timezone.utc)
    cutoff = current - timedelta(
        days=retention_days
        if retention_days is not None
        else settings.DOCUMENT_RETENTION_DAYS
    )

    total_deleted = 0
    total_skipped = 0
    while True:
        # Deleted rows disappear from the result; skip past rows kept because
        # their file could not be removed so the loop always makes progress.
        result = await session.execute(
            select(Document)
            .where(Document.created_at < cutoff)
            .order_by(Document.created_at, Document.id)
            .offset(total_skipped)
            .limit(batch_size)
        )
        batch = result.scalars().all()
        if not batch:
            break
        deleted = await _purge_batch(session, batch)
        total_deleted += deleted
        total_skipped += len(batch) - deleted

    if total_deleted or total_skipped:
        logger.info(
            "Document retention purge: deleted %d, skipped %d (file not removable)",
            total_deleted,
            total_skipped,
        )
    return total_deleted
