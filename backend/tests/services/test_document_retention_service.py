"""Tests for automatic deletion of expired uploaded documents (GDPR retention)."""

import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.services.document_retention_service import (
    get_document_expiry,
    purge_expired_documents,
)

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=timezone.utc)


def _make_document(file_path: str) -> MagicMock:
    document = MagicMock()
    document.id = uuid.uuid4()
    document.file_path = file_path
    return document


def _mock_session(*batches: list[MagicMock]) -> AsyncMock:
    """Session whose successive SELECTs return the given batches, then nothing."""
    results = []
    for batch in [*batches, []]:
        result = MagicMock()
        result.scalars.return_value.all.return_value = batch
        results.append(result)
    session = AsyncMock()
    session.execute.side_effect = results
    session.delete = AsyncMock()
    return session


class TestGetDocumentExpiry:
    def test_adds_retention_window_to_created_at(self) -> None:
        assert get_document_expiry(NOW, retention_days=30) == NOW + timedelta(days=30)

    def test_defaults_to_configured_retention(self) -> None:
        with patch(
            "app.services.document_retention_service.settings.DOCUMENT_RETENTION_DAYS",
            7,
        ):
            assert get_document_expiry(NOW) == NOW + timedelta(days=7)


class TestPurgeExpiredDocuments:
    @pytest.mark.asyncio
    async def test_deletes_file_and_row_for_expired_documents(
        self, tmp_path: Path
    ) -> None:
        stored = tmp_path / "doc.pdf"
        stored.write_bytes(b"%PDF-1.4")
        document = _make_document(str(stored))
        session = _mock_session([document])

        count = await purge_expired_documents(session, retention_days=30, now=NOW)

        assert count == 1
        assert not stored.exists()
        session.delete.assert_awaited_once_with(document)
        session.commit.assert_awaited()

    @pytest.mark.asyncio
    async def test_missing_file_still_deletes_row(self, tmp_path: Path) -> None:
        document = _make_document(str(tmp_path / "already-gone.pdf"))
        session = _mock_session([document])

        count = await purge_expired_documents(session, retention_days=30, now=NOW)

        assert count == 1
        session.delete.assert_awaited_once_with(document)

    @pytest.mark.asyncio
    async def test_keeps_row_when_file_cannot_be_removed(self, tmp_path: Path) -> None:
        """A row is never dropped while its file survives — that would orphan PII."""
        stored = tmp_path / "locked.pdf"
        stored.write_bytes(b"%PDF-1.4")
        document = _make_document(str(stored))
        session = _mock_session([document])

        with patch(
            "app.services.document_retention_service.os.remove",
            side_effect=PermissionError("denied"),
        ):
            count = await purge_expired_documents(session, retention_days=30, now=NOW)

        assert count == 0
        session.delete.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_nothing_expired_is_a_no_op(self) -> None:
        session = _mock_session()

        count = await purge_expired_documents(session, retention_days=30, now=NOW)

        assert count == 0
        session.delete.assert_not_awaited()
        session.commit.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_processes_all_batches(self, tmp_path: Path) -> None:
        first = [_make_document(str(tmp_path / f"a{i}.pdf")) for i in range(2)]
        second = [_make_document(str(tmp_path / "b.pdf"))]
        session = _mock_session(first, second)

        count = await purge_expired_documents(
            session, retention_days=30, now=NOW, batch_size=2
        )

        assert count == 3
        assert session.delete.await_count == 3

    @pytest.mark.asyncio
    async def test_selects_by_created_at_before_cutoff(self) -> None:
        session = _mock_session()

        await purge_expired_documents(session, retention_days=30, now=NOW)

        stmt = session.execute.call_args_list[0][0][0]
        compiled = stmt.compile()
        assert "document.created_at <" in str(compiled)
        assert NOW - timedelta(days=30) in compiled.params.values()

    @pytest.mark.asyncio
    async def test_does_not_log_file_paths(self, tmp_path: Path) -> None:
        document = _make_document(str(tmp_path / "Kaufvertrag_Mustermann.pdf"))
        session = _mock_session([document])

        with patch("app.services.document_retention_service.logger") as mock_logger:
            await purge_expired_documents(session, retention_days=30, now=NOW)

        logged = " ".join(str(c) for c in mock_logger.mock_calls)
        assert "Mustermann" not in logged
