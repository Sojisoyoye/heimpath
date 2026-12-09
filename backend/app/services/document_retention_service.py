"""Automatic deletion of uploaded documents after the retention window (GDPR).

Uploaded contracts contain personal data of buyers and sellers. Documents are
deleted ``settings.DOCUMENT_RETENTION_DAYS`` after upload by a daily job:

1. Stored file first, then the database row. The translation goes with the row
   via the ``ON DELETE CASCADE`` foreign key, and notifications that link to the
   document are deleted too.
2. A sweep removes stored files that no document references any more (crash
   leftovers) once they are older than the window.
3. Contract-explainer analyses (which quote contract personal data) are
   deleted after the same window; their share links stop working with them.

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
from typing import Any

import sentry_sdk
from sqlalchemy import Row, delete, select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.data_retention import get_retention_days
from app.models.contract import ContractAnalysis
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
    # Rows deleted whose file was already gone. A high count usually means the
    # job cannot see the API's upload directory (e.g. no shared volume).
    missing_files: int = 0
    orphans_removed: int = 0
    contract_analyses_deleted: int = 0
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


FILE_REMOVED = "removed"
FILE_MISSING = "missing"
FILE_NOT_REMOVED = "not_removed"


def _remove_stored_file_outcome(file_path: str | None) -> str:
    """Delete a stored upload and report what happened.

    Paths outside ``settings.UPLOAD_DIR`` are never touched (defence in depth)
    and count as not removed, so their row is kept for investigation.
    """
    if not file_path:
        return FILE_MISSING
    if not _is_inside_upload_dir(file_path):
        return FILE_NOT_REMOVED
    try:
        os.remove(file_path)
    except FileNotFoundError:
        return FILE_MISSING
    except OSError:
        return FILE_NOT_REMOVED
    return FILE_REMOVED


def remove_stored_file(file_path: str | None) -> bool:
    """Delete a stored upload. Returns False if the file was not removed.

    A file that is already gone counts as removed.
    """
    return _remove_stored_file_outcome(file_path) != FILE_NOT_REMOVED


def _document_action_urls(document_ids: Iterable[uuid.UUID]) -> list[str]:
    return [f"/documents/{document_id}" for document_id in document_ids]


async def _purge_batch(
    session: AsyncSession, rows: Sequence[Row], result: PurgeResult
) -> int:
    """Delete files, then rows and their notifications, for one batch.

    Rows are deleted in bulk so translations (large JSONB) are never loaded;
    the database cascade removes them.
    """
    removable: list[uuid.UUID] = []
    for row in rows:
        outcome = await asyncio.to_thread(_remove_stored_file_outcome, row.file_path)
        if outcome == FILE_NOT_REMOVED:
            continue
        if outcome == FILE_MISSING:
            result.missing_files += 1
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

    Known benign race: a retry queued just before expiry may find its document
    already purged (the worker sets PROCESSING after dequeuing); the worker
    then logs "not found" and does nothing.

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
        deleted = await _purge_batch(session, rows, result)
        result.deleted += deleted
        result.skipped += len(rows) - deleted
    return result


async def purge_expired_contract_analyses(
    session: AsyncSession,
    retention_days: int | None = None,
    now: datetime | None = None,
) -> int:
    """Delete contract-explainer analyses created before the retention cutoff.

    Analyses have no stored file, so a single bulk delete is enough; their
    public share links stop resolving once the row is gone.

    Returns:
        Number of analyses deleted.
    """
    current = now or datetime.now(timezone.utc)
    cutoff = current - timedelta(days=get_retention_days(retention_days))
    # contract_analysis.created_at is not indexed: fine at the current table
    # size (daily run); add an index if the table grows large.
    deleted = await session.execute(
        delete(ContractAnalysis).where(ContractAnalysis.created_at < cutoff)
    )
    await session.commit()
    return deleted.rowcount or 0


def _list_old_upload_files(cutoff: datetime) -> list[str]:
    """Names of regular files directly in the upload dir modified before ``cutoff``.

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
                old_files.append(entry.name)
    return old_files


async def sweep_orphaned_files(
    session: AsyncSession,
    retention_days: int | None = None,
    now: datetime | None = None,
) -> int:
    """Remove stored files older than the window that no document references.

    Files are matched on ``Document.stored_filename`` (the UUID file name), not
    on the absolute path, so a different mount path in the worker cannot make
    a referenced file look orphaned.

    Returns:
        Number of orphaned files removed.
    """
    current = now or datetime.now(timezone.utc)
    cutoff = current - timedelta(days=get_retention_days(retention_days))
    candidates = await asyncio.to_thread(_list_old_upload_files, cutoff)
    upload_dir = _upload_dir()

    removed = 0
    for start in range(0, len(candidates), _REFERENCE_LOOKUP_CHUNK):
        chunk = candidates[start : start + _REFERENCE_LOOKUP_CHUNK]
        referenced = set(
            (
                await session.execute(
                    select(Document.stored_filename).where(
                        Document.stored_filename.in_(chunk)
                    )
                )
            )
            .scalars()
            .all()
        )
        for name in chunk:
            if name in referenced:
                continue
            outcome = await asyncio.to_thread(
                _remove_stored_file_outcome, str(upload_dir / name)
            )
            if outcome == FILE_REMOVED:
                removed += 1
    return removed


@asynccontextmanager
async def _purge_lock(session: AsyncSession) -> AsyncIterator[bool]:
    """Hold a Postgres advisory lock on a dedicated connection.

    The purge commits per batch, which returns the session's connection to
    the pool, so the session-level lock lives on its own connection. That
    connection runs in AUTOCOMMIT so it does not sit "idle in transaction"
    for the whole run. If the unlock fails, the connection is invalidated
    (closing it releases the lock) instead of returning a locked connection
    to the pool, and the purge result is not turned into a failure.
    """
    async with session.bind.connect() as raw_conn:
        lock_conn = await raw_conn.execution_options(isolation_level="AUTOCOMMIT")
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
                try:
                    await lock_conn.execute(
                        text("SELECT pg_advisory_unlock(:key)"),
                        {"key": PURGE_ADVISORY_LOCK_KEY},
                    )
                except Exception:
                    logger.exception(
                        "Releasing the document retention lock failed; "
                        "invalidating its connection"
                    )
                    await lock_conn.invalidate()


async def run_document_retention(
    session: AsyncSession,
    retention_days: int | None = None,
    now: datetime | None = None,
    batch_size: int = DEFAULT_BATCH_SIZE,
) -> PurgeResult:
    """Run the full retention job: contract analyses, documents, orphaned files.

    Concurrent runs (scheduled job and admin trigger) are serialised with an
    advisory lock; a run that cannot take the lock does nothing.

    Each step runs even if an earlier one fails, so one failure (e.g. an
    unreadable upload dir) never blocks the other GDPR deletions. The first
    error is re-raised at the end so the job heartbeat is not recorded.
    """
    result = PurgeResult()
    errors: list[Exception] = []

    async def _run_step(name: str, step: Any) -> Any:
        try:
            return await step()
        except Exception as exc:  # noqa: BLE001 - isolate steps, re-raised below
            logger.exception("Document retention step %s failed", name)
            sentry_sdk.capture_exception(exc)
            errors.append(exc)
            await session.rollback()
            return None

    async with _purge_lock(session) as acquired:
        if not acquired:
            logger.info("Document retention purge already running; skipped")
            return PurgeResult(locked=True)

        contracts_deleted = await _run_step(
            "contract_analyses",
            lambda: purge_expired_contract_analyses(
                session, retention_days=retention_days, now=now
            ),
        )
        documents = await _run_step(
            "documents",
            lambda: purge_expired_documents(
                session, retention_days=retention_days, now=now, batch_size=batch_size
            ),
        )
        orphans_removed = await _run_step(
            "orphaned_files",
            lambda: sweep_orphaned_files(
                session, retention_days=retention_days, now=now
            ),
        )

    if documents is not None:
        result = documents
    result.contract_analyses_deleted = contracts_deleted or 0
    result.orphans_removed = orphans_removed or 0

    if (
        result.deleted
        or result.skipped
        or result.orphans_removed
        or result.contract_analyses_deleted
    ):
        logger.info(
            "Document retention purge: deleted %d, skipped %d (file not removable), "
            "file already missing %d, orphaned files removed %d, "
            "contract analyses deleted %d",
            result.deleted,
            result.skipped,
            result.missing_files,
            result.orphans_removed,
            result.contract_analyses_deleted,
        )
    if result.missing_files:
        logger.warning(
            "Document retention purge: %d deleted document(s) had no stored file; "
            "check that this process shares the API's upload directory",
            result.missing_files,
        )
    if errors:
        raise errors[0]
    return result


def get_user_document_file_paths(session: Session, user_id: uuid.UUID) -> list[str]:
    """Stored file paths of every document a user owns."""
    return list(
        session.execute(select(Document.file_path).where(Document.user_id == user_id))
        .scalars()
        .all()
    )


def remove_stored_files(file_paths: Iterable[str]) -> int:
    """Delete stored uploads (blocking I/O; run in a thread from async code).

    Returns:
        Number of files that could not be removed; the daily orphan sweep
        retries them.
    """
    failed = sum(1 for file_path in file_paths if not remove_stored_file(file_path))
    if failed:
        logger.warning(
            "Account deletion: %d document file(s) left for the orphan sweep", failed
        )
    return failed


def remove_user_document_files(session: Session, user_id: uuid.UUID) -> int:
    """Delete every stored document file of a user (account deletion, GDPR).

    Call before deleting the user: the rows go with the ``ON DELETE CASCADE``
    foreign key, but the files on disk would otherwise stay behind.

    Returns:
        Number of files that could not be removed.
    """
    return remove_stored_files(get_user_document_file_paths(session, user_id))
