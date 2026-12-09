"""Automatic deletion of uploaded documents after the retention window (GDPR).

Uploaded contracts contain personal data of buyers and sellers. Documents are
deleted ``settings.DOCUMENT_RETENTION_DAYS`` after upload by a daily job:

1. Stored file first, then the database row. The translation goes with the row
   via the ``ON DELETE CASCADE`` foreign key, and notifications that link to the
   document are deleted too.
2. A sweep removes stored files that no document references any more (crash
   leftovers) once they are older than the window.

Files are only ever removed inside ``settings.UPLOAD_DIR``. Only counts are
logged — never file paths, filenames or document content.
"""

import asyncio
import logging
import os
import uuid
from collections.abc import AsyncIterator, Iterable, Sequence
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy import Row, delete, select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.data_retention import get_retention_days
from app.models.document import Document, DocumentStatus
from app.models.notification import Notification

logger = logging.getLogger(__name__)

DEFAULT_BATCH_SIZE = 200
_REFERENCE_LOOKUP_CHUNK = 500
# Arbitrary constant key for the Postgres advisory lock that serialises purges.
PURGE_ADVISORY_LOCK_KEY = 309_001


@dataclass
class PurgeResult:
    """Outcome of one retention run (counts only)."""

    deleted: int = 0
    skipped: int = 0
    orphans_removed: int = 0
    locked: bool = False


def _upload_dir() -> Path:
    return Path(settings.UPLOAD_DIR).resolve()


def _is_inside_upload_dir(file_path: str) -> bool:
    """True if ``file_path`` resolves to a location inside the upload directory."""
    try:
        Path(file_path).resolve().relative_to(_upload_dir())
    except (OSError, ValueError):
        return False
    return True


def remove_stored_file(file_path: str | None) -> bool:
    """Delete a stored upload. Returns False if the file was not removed.

    Paths outside ``settings.UPLOAD_DIR`` are never touched (defence in depth)
    and count as not removed, so their row is kept for investigation.
    """
    if not file_path:
        return True
    if not _is_inside_upload_dir(file_path):
        return False
    try:
        os.remove(file_path)
    except FileNotFoundError:
        return True
    except OSError:
        return False
    return True


def _document_action_urls(document_ids: Iterable[uuid.UUID]) -> list[str]:
    return [f"/documents/{document_id}" for document_id in document_ids]


async def _purge_batch(session: AsyncSession, rows: Sequence[Row]) -> int:
    """Delete files, then rows and their notifications, for one batch.

    Rows are deleted in bulk so translations (large JSONB) are never loaded;
    the database cascade removes them.
    """
    removable: list[uuid.UUID] = []
    for row in rows:
        if await asyncio.to_thread(remove_stored_file, row.file_path):
            removable.append(row.id)
    if removable:
        await session.execute(
            delete(Notification).where(
                Notification.action_url.in_(_document_action_urls(removable))
            )
        )
        await session.execute(delete(Document).where(Document.id.in_(removable)))
    await session.commit()
    return len(removable)


async def purge_expired_documents(
    session: AsyncSession,
    retention_days: int | None = None,
    now: datetime | None = None,
    batch_size: int = DEFAULT_BATCH_SIZE,
) -> PurgeResult:
    """Delete every document uploaded before the retention cutoff.

    Documents still being processed are skipped and picked up the next day
    (stuck ones are marked failed by the stuck-document cleanup). A document
    whose file cannot be removed keeps its row and is retried next run.

    Args:
        session: Async database session.
        retention_days: Override for ``settings.DOCUMENT_RETENTION_DAYS``.
        now: Override for the current time (tests).
        batch_size: Rows loaded per iteration, to bound memory use.

    Returns:
        Counts of deleted and skipped documents.
    """
    current = now or datetime.now(timezone.utc)
    cutoff = current - timedelta(days=get_retention_days(retention_days))

    result = PurgeResult()
    while True:
        # Deleted rows disappear from the result; skip past rows kept because
        # their file could not be removed so the loop always makes progress.
        rows = (
            await session.execute(
                select(Document.id, Document.file_path)
                .where(Document.created_at < cutoff)
                .where(Document.status != DocumentStatus.PROCESSING.value)
                .order_by(Document.created_at, Document.id)
                .offset(result.skipped)
                .limit(batch_size)
            )
        ).all()
        if not rows:
            break
        deleted = await _purge_batch(session, rows)
        result.deleted += deleted
        result.skipped += len(rows) - deleted
    return result


def _list_old_upload_files(cutoff: datetime) -> list[str]:
    """Regular files directly in the upload dir last modified before ``cutoff``.

    Symlinks and sub-directories are ignored, so nothing outside the upload
    directory can be reached.
    """
    upload_dir = _upload_dir()
    if not upload_dir.is_dir():
        return []
    cutoff_ts = cutoff.timestamp()
    old_files: list[str] = []
    with os.scandir(upload_dir) as entries:
        for entry in entries:
            if not entry.is_file(follow_symlinks=False):
                continue
            if entry.stat(follow_symlinks=False).st_mtime < cutoff_ts:
                old_files.append(str(upload_dir / entry.name))
    return old_files


async def sweep_orphaned_files(
    session: AsyncSession,
    retention_days: int | None = None,
    now: datetime | None = None,
) -> int:
    """Remove stored files older than the window that no document references.

    Returns:
        Number of orphaned files removed.
    """
    current = now or datetime.now(timezone.utc)
    cutoff = current - timedelta(days=get_retention_days(retention_days))
    candidates = await asyncio.to_thread(_list_old_upload_files, cutoff)

    removed = 0
    for start in range(0, len(candidates), _REFERENCE_LOOKUP_CHUNK):
        chunk = candidates[start : start + _REFERENCE_LOOKUP_CHUNK]
        referenced = set(
            (
                await session.execute(
                    select(Document.file_path).where(Document.file_path.in_(chunk))
                )
            )
            .scalars()
            .all()
        )
        for file_path in chunk:
            if file_path in referenced:
                continue
            if await asyncio.to_thread(remove_stored_file, file_path):
                removed += 1
    return removed


@asynccontextmanager
async def _purge_lock(session: AsyncSession) -> AsyncIterator[bool]:
    """Hold a Postgres advisory lock on a dedicated connection.

    The purge commits per batch, which returns the session's connection to
    the pool, so the session-level lock lives on its own connection.
    """
    async with session.bind.connect() as lock_conn:
        acquired = bool(
            await lock_conn.scalar(
                text("SELECT pg_try_advisory_lock(:key)"),
                {"key": PURGE_ADVISORY_LOCK_KEY},
            )
        )
        try:
            yield acquired
        finally:
            if acquired:
                await lock_conn.execute(
                    text("SELECT pg_advisory_unlock(:key)"),
                    {"key": PURGE_ADVISORY_LOCK_KEY},
                )


async def run_document_retention(
    session: AsyncSession,
    retention_days: int | None = None,
    now: datetime | None = None,
    batch_size: int = DEFAULT_BATCH_SIZE,
) -> PurgeResult:
    """Run the full retention job: purge expired documents, then orphaned files.

    Concurrent runs (scheduled job and admin trigger) are serialised with an
    advisory lock; a run that cannot take the lock does nothing.
    """
    async with _purge_lock(session) as acquired:
        if not acquired:
            logger.info("Document retention purge already running; skipped")
            return PurgeResult(locked=True)
        result = await purge_expired_documents(
            session, retention_days=retention_days, now=now, batch_size=batch_size
        )
        result.orphans_removed = await sweep_orphaned_files(
            session, retention_days=retention_days, now=now
        )

    if result.deleted or result.skipped or result.orphans_removed:
        logger.info(
            "Document retention purge: deleted %d, skipped %d (file not removable), "
            "orphaned files removed %d",
            result.deleted,
            result.skipped,
            result.orphans_removed,
        )
    return result


def remove_user_document_files(session: Session, user_id: uuid.UUID) -> int:
    """Delete every stored document file of a user (account deletion, GDPR).

    Call before deleting the user: the rows go with the ``ON DELETE CASCADE``
    foreign key, but the files on disk would otherwise stay behind. Files that
    cannot be removed are left to the daily orphan sweep.

    Returns:
        Number of files that could not be removed.
    """
    file_paths = (
        session.execute(select(Document.file_path).where(Document.user_id == user_id))
        .scalars()
        .all()
    )
    failed = sum(1 for file_path in file_paths if not remove_stored_file(file_path))
    if failed:
        logger.warning(
            "Account deletion: %d document file(s) left for the orphan sweep", failed
        )
    return failed
