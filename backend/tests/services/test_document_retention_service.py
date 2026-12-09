"""Unit tests for automatic deletion of expired documents (GDPR retention).

These use mocked sessions; ``tests/tasks/test_document_retention_db.py`` covers the same
flow against Postgres (cascades, batching, cutoff boundaries).
"""

import os
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.core.data_retention import get_document_expiry
from app.services import document_retention_service as retention
from app.services.document_retention_service import (
    PurgeResult,
    purge_expired_documents,
    remove_stored_file,
    remove_user_document_files,
    run_document_retention,
    sweep_orphaned_files,
)

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=timezone.utc)


@pytest.fixture
def upload_dir(tmp_path: Path):
    """Point settings.UPLOAD_DIR at a temporary directory."""
    directory = tmp_path / "uploads"
    directory.mkdir()
    with patch.object(retention.settings, "UPLOAD_DIR", str(directory)):
        yield directory


def _row(file_path: str) -> SimpleNamespace:
    return SimpleNamespace(id=uuid.uuid4(), file_path=file_path)


def _mock_session(*batches: list[SimpleNamespace]) -> AsyncMock:
    """Session whose successive SELECTs return the given batches, then nothing.

    DELETE statements are recorded in ``session.deletes``.
    """
    pending = [*batches, []]
    session = AsyncMock()
    session.deletes = []
    session.selects = []

    async def _execute(stmt, *_args, **_kwargs):
        result = MagicMock()
        if stmt.is_select:
            session.selects.append(stmt)
            result.all.return_value = pending.pop(0) if pending else []
        else:
            session.deletes.append(stmt)
        return result

    session.execute.side_effect = _execute
    return session


def _deleted_tables(session: AsyncMock) -> list[str]:
    return [stmt.table.name for stmt in session.deletes]


class TestGetDocumentExpiry:
    def test_adds_retention_window_to_created_at(self) -> None:
        assert get_document_expiry(NOW, retention_days=30) == NOW + timedelta(days=30)

    def test_defaults_to_configured_retention(self) -> None:
        with patch(
            "app.core.data_retention.settings.DOCUMENT_RETENTION_DAYS",
            7,
        ):
            assert get_document_expiry(NOW) == NOW + timedelta(days=7)


class TestRemoveStoredFile:
    def test_removes_file_inside_upload_dir(self, upload_dir: Path) -> None:
        stored = upload_dir / "doc.pdf"
        stored.write_bytes(b"%PDF-1.4")

        assert remove_stored_file(str(stored)) is True
        assert not stored.exists()

    def test_missing_file_counts_as_removed(self, upload_dir: Path) -> None:
        assert remove_stored_file(str(upload_dir / "gone.pdf")) is True

    def test_refuses_paths_outside_upload_dir(
        self, upload_dir: Path, tmp_path: Path
    ) -> None:
        outside = tmp_path / "outside.pdf"
        outside.write_bytes(b"%PDF-1.4")

        assert remove_stored_file(str(outside)) is False
        assert remove_stored_file(str(upload_dir / ".." / "outside.pdf")) is False
        assert outside.exists()

    def test_empty_path_is_a_no_op(self) -> None:
        assert remove_stored_file(None) is True
        assert remove_stored_file("") is True


class TestPurgeExpiredDocuments:
    @pytest.mark.asyncio
    async def test_deletes_file_row_and_notifications(self, upload_dir: Path) -> None:
        stored = upload_dir / "doc.pdf"
        stored.write_bytes(b"%PDF-1.4")
        row = _row(str(stored))
        session = _mock_session([row])

        result = await purge_expired_documents(session, retention_days=30, now=NOW)

        assert result.deleted == 1
        assert not stored.exists()
        assert _deleted_tables(session) == ["notification", "document"]
        notification_stmt = session.deletes[0].compile()
        assert f"/documents/{row.id}" in str(notification_stmt.params)
        session.commit.assert_awaited()

    @pytest.mark.asyncio
    async def test_missing_file_still_deletes_row(self, upload_dir: Path) -> None:
        session = _mock_session([_row(str(upload_dir / "already-gone.pdf"))])

        result = await purge_expired_documents(session, retention_days=30, now=NOW)

        assert result.deleted == 1
        assert result.missing_files == 1
        assert "document" in _deleted_tables(session)

    @pytest.mark.asyncio
    async def test_removed_file_is_not_counted_as_missing(
        self, upload_dir: Path
    ) -> None:
        stored = upload_dir / "doc.pdf"
        stored.write_bytes(b"%PDF-1.4")
        session = _mock_session([_row(str(stored))])

        result = await purge_expired_documents(session, retention_days=30, now=NOW)

        assert result.missing_files == 0

    @pytest.mark.asyncio
    async def test_keeps_row_when_file_cannot_be_removed(
        self, upload_dir: Path
    ) -> None:
        """A row is never dropped while its file survives — that would orphan PII."""
        stored = upload_dir / "locked.pdf"
        stored.write_bytes(b"%PDF-1.4")
        session = _mock_session([_row(str(stored))])

        with patch(
            "app.services.document_retention_service.os.remove",
            side_effect=PermissionError("denied"),
        ):
            result = await purge_expired_documents(session, retention_days=30, now=NOW)

        assert result.deleted == 0
        assert result.skipped == 1
        assert session.deletes == []

    @pytest.mark.asyncio
    async def test_nothing_expired_is_a_no_op(self) -> None:
        session = _mock_session()

        result = await purge_expired_documents(session, retention_days=30, now=NOW)

        assert result == PurgeResult()
        assert session.deletes == []
        session.commit.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_processes_all_batches_and_advances_offset_past_kept_rows(
        self, upload_dir: Path
    ) -> None:
        locked = upload_dir / "locked.pdf"
        locked.write_bytes(b"%PDF-1.4")
        first = [_row(str(locked)), _row(str(upload_dir / "a.pdf"))]
        second = [_row(str(upload_dir / "b.pdf"))]
        session = _mock_session(first, second)
        real_remove = os.remove

        def _remove(path: str) -> None:
            if path == str(locked):
                raise PermissionError("denied")
            real_remove(path)

        with patch("app.services.document_retention_service.os.remove", _remove):
            result = await purge_expired_documents(
                session, retention_days=30, now=NOW, batch_size=2
            )

        assert result.deleted == 2
        assert result.skipped == 1
        offsets = [stmt._offset for stmt in session.selects]
        assert offsets == [0, 1, 1]

    @pytest.mark.asyncio
    async def test_selects_expired_documents_not_in_processing(self) -> None:
        session = _mock_session()

        await purge_expired_documents(session, retention_days=30, now=NOW)

        compiled = session.selects[0].compile()
        sql = str(compiled)
        assert "document.created_at <" in sql
        assert "document.status !=" in sql
        assert NOW - timedelta(days=30) in compiled.params.values()
        assert "processing" in compiled.params.values()

    @pytest.mark.asyncio
    async def test_does_not_log_file_paths(self, upload_dir: Path) -> None:
        session = _mock_session([_row(str(upload_dir / "Kaufvertrag_Mustermann.pdf"))])

        with (
            patch.object(
                retention, "_purge_lock", side_effect=lambda _s: _lock(acquired=True)
            ),
            patch("app.services.document_retention_service.logger") as mock_logger,
        ):
            await run_document_retention(session, retention_days=30, now=NOW)

        logged = " ".join(str(c) for c in mock_logger.mock_calls)
        assert "Mustermann" not in logged


@asynccontextmanager
async def _lock(acquired: bool):
    yield acquired


class TestSweepOrphanedFiles:
    @pytest.mark.asyncio
    async def test_removes_old_unreferenced_files_only(self, upload_dir: Path) -> None:
        old_orphan = upload_dir / "orphan.pdf"
        old_referenced = upload_dir / "referenced.pdf"
        fresh_orphan = upload_dir / "fresh.pdf"
        for path in (old_orphan, old_referenced, fresh_orphan):
            path.write_bytes(b"%PDF-1.4")
        old = (NOW - timedelta(days=31)).timestamp()
        os.utime(old_orphan, (old, old))
        os.utime(old_referenced, (old, old))
        os.utime(fresh_orphan, (NOW.timestamp(), NOW.timestamp()))

        session = AsyncMock()
        result = MagicMock()
        # Matched on stored_filename (the bare UUID file name), not the full path.
        result.scalars.return_value.all.return_value = [old_referenced.name]
        session.execute.return_value = result

        removed = await sweep_orphaned_files(session, retention_days=30, now=NOW)

        assert removed == 1
        lookup = session.execute.await_args.args[0].compile()
        assert "document.stored_filename IN" in str(lookup)
        assert not old_orphan.exists()
        assert old_referenced.exists()
        assert fresh_orphan.exists()

    @pytest.mark.asyncio
    async def test_ignores_symlinks_and_subdirectories(
        self, upload_dir: Path, tmp_path: Path
    ) -> None:
        target = tmp_path / "outside.pdf"
        target.write_bytes(b"%PDF-1.4")
        link = upload_dir / "link.pdf"
        link.symlink_to(target)
        (upload_dir / "nested").mkdir()
        old = (NOW - timedelta(days=31)).timestamp()
        os.utime(link, (old, old), follow_symlinks=False)

        session = AsyncMock()

        removed = await sweep_orphaned_files(session, retention_days=30, now=NOW)

        assert removed == 0
        assert target.exists()
        assert link.is_symlink()
        session.execute.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_missing_upload_dir_is_a_no_op(self, tmp_path: Path) -> None:
        with patch.object(
            retention.settings, "UPLOAD_DIR", str(tmp_path / "does-not-exist")
        ):
            removed = await sweep_orphaned_files(
                AsyncMock(), retention_days=30, now=NOW
            )

        assert removed == 0


class TestRunDocumentRetention:
    @pytest.mark.asyncio
    async def test_skips_when_another_run_holds_the_lock(self) -> None:
        session = AsyncMock()

        with (
            patch.object(
                retention, "_purge_lock", side_effect=lambda _s: _lock(acquired=False)
            ),
            patch.object(
                retention, "purge_expired_documents", new_callable=AsyncMock
            ) as mock_purge,
        ):
            result = await run_document_retention(session)

        assert result.locked is True
        mock_purge.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_runs_purge_then_orphan_sweep(self) -> None:
        session = AsyncMock()

        with (
            patch.object(
                retention, "_purge_lock", side_effect=lambda _s: _lock(acquired=True)
            ),
            patch.object(
                retention,
                "purge_expired_documents",
                new_callable=AsyncMock,
                return_value=PurgeResult(deleted=3),
            ),
            patch.object(
                retention,
                "sweep_orphaned_files",
                new_callable=AsyncMock,
                return_value=2,
            ),
            patch.object(
                retention,
                "purge_expired_contract_analyses",
                new_callable=AsyncMock,
                return_value=5,
            ) as mock_contracts,
        ):
            result = await run_document_retention(session)

        assert result.deleted == 3
        assert result.orphans_removed == 2
        assert result.contract_analyses_deleted == 5
        mock_contracts.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_failing_step_does_not_stop_the_others_and_is_reraised(
        self,
    ) -> None:
        session = AsyncMock()
        order: list[str] = []

        async def _contracts(*_a: object, **_k: object) -> int:
            order.append("contracts")
            return 4

        async def _documents(*_a: object, **_k: object) -> PurgeResult:
            order.append("documents")
            return PurgeResult(deleted=3)

        async def _sweep(*_a: object, **_k: object) -> int:
            order.append("sweep")
            raise PermissionError("scandir denied")

        with (
            patch.object(
                retention, "_purge_lock", side_effect=lambda _s: _lock(acquired=True)
            ),
            patch.object(
                retention, "purge_expired_contract_analyses", side_effect=_contracts
            ),
            patch.object(retention, "purge_expired_documents", side_effect=_documents),
            patch.object(retention, "sweep_orphaned_files", side_effect=_sweep),
            patch.object(retention.sentry_sdk, "capture_exception") as mock_capture,
            pytest.raises(PermissionError),
        ):
            await run_document_retention(session)

        assert order == ["contracts", "documents", "sweep"]
        mock_capture.assert_called_once()

    @pytest.mark.asyncio
    async def test_failing_document_purge_still_runs_sweep_and_contracts(
        self,
    ) -> None:
        session = AsyncMock()

        with (
            patch.object(
                retention, "_purge_lock", side_effect=lambda _s: _lock(acquired=True)
            ),
            patch.object(
                retention,
                "purge_expired_contract_analyses",
                new_callable=AsyncMock,
                return_value=1,
            ) as mock_contracts,
            patch.object(
                retention,
                "purge_expired_documents",
                new_callable=AsyncMock,
                side_effect=RuntimeError("db hiccup"),
            ),
            patch.object(
                retention,
                "sweep_orphaned_files",
                new_callable=AsyncMock,
                return_value=0,
            ) as mock_sweep,
            patch.object(retention.sentry_sdk, "capture_exception"),
            pytest.raises(RuntimeError),
        ):
            await run_document_retention(session)

        mock_contracts.assert_awaited_once()
        mock_sweep.assert_awaited_once()


class TestRemoveUserDocumentFiles:
    def test_removes_every_stored_file_of_the_user(self, upload_dir: Path) -> None:
        files = [upload_dir / f"{i}.pdf" for i in range(2)]
        for path in files:
            path.write_bytes(b"%PDF-1.4")
        session = MagicMock()
        session.execute.return_value.scalars.return_value.all.return_value = [
            str(path) for path in files
        ]

        failed = remove_user_document_files(session, uuid.uuid4())

        assert failed == 0
        assert not any(path.exists() for path in files)

    def test_reports_files_left_for_the_orphan_sweep(self, upload_dir: Path) -> None:
        stored = upload_dir / "locked.pdf"
        stored.write_bytes(b"%PDF-1.4")
        session = MagicMock()
        session.execute.return_value.scalars.return_value.all.return_value = [
            str(stored)
        ]

        with patch(
            "app.services.document_retention_service.os.remove",
            side_effect=PermissionError("denied"),
        ):
            failed = remove_user_document_files(session, uuid.uuid4())

        assert failed == 1


class TestPurgeLock:
    @staticmethod
    def _session_with_lock_conn(lock_conn: AsyncMock) -> MagicMock:
        raw_conn = AsyncMock()
        raw_conn.execution_options.return_value = lock_conn

        @asynccontextmanager
        async def _connect():
            yield raw_conn

        session = MagicMock()
        session.bind.connect = _connect
        session.raw_conn = raw_conn
        return session

    @pytest.mark.asyncio
    async def test_uses_autocommit_and_releases_lock(self) -> None:
        lock_conn = AsyncMock()
        lock_conn.scalar.return_value = True
        session = self._session_with_lock_conn(lock_conn)

        async with retention._purge_lock(session) as acquired:
            assert acquired is True

        session.raw_conn.execution_options.assert_awaited_once_with(
            isolation_level="AUTOCOMMIT"
        )
        unlock_sql = str(lock_conn.execute.await_args.args[0])
        assert "pg_advisory_unlock" in unlock_sql
        lock_conn.invalidate.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_failed_unlock_invalidates_connection_without_raising(
        self,
    ) -> None:
        lock_conn = AsyncMock()
        lock_conn.scalar.return_value = True
        lock_conn.execute.side_effect = RuntimeError("connection lost")
        session = self._session_with_lock_conn(lock_conn)

        async with retention._purge_lock(session) as acquired:
            assert acquired is True

        lock_conn.invalidate.assert_awaited_once()

    @pytest.mark.asyncio
    async def test_not_acquired_does_not_unlock(self) -> None:
        lock_conn = AsyncMock()
        lock_conn.scalar.return_value = False
        session = self._session_with_lock_conn(lock_conn)

        async with retention._purge_lock(session) as acquired:
            assert acquired is False

        lock_conn.execute.assert_not_awaited()
