"""Postgres-backed tests for the document retention purge (GDPR).

Uses timestamps in 2001 so documents created by other tests are never inside
the purge window.
"""

import uuid
from collections.abc import AsyncGenerator
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

import pytest
import pytest_asyncio
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import NullPool
from sqlmodel import Session

from app.core.config import settings
from app.models import User
from app.models.contract import ContractAnalysis
from app.models.document import Document, DocumentStatus, DocumentTranslation
from app.models.notification import Notification, NotificationType
from app.services import document_retention_service as retention
from app.services.document_retention_service import (
    PURGE_ADVISORY_LOCK_KEY,
    purge_expired_contract_analyses,
    purge_expired_documents,
    run_document_retention,
)
from tests.utils.user import create_random_user

NOW = datetime(2001, 3, 1, 12, 0, tzinfo=timezone.utc)
CUTOFF = NOW - timedelta(days=30)


@pytest.fixture
def upload_dir(tmp_path: Path):
    directory = tmp_path / "uploads"
    directory.mkdir()
    with patch.object(retention.settings, "UPLOAD_DIR", str(directory)):
        yield directory


@pytest.fixture
def owner(db: Session):
    user = create_random_user(db)
    yield user
    stale = db.get(User, user.id)
    if stale is not None:
        db.delete(stale)
        db.commit()


@pytest_asyncio.fixture
async def engine() -> AsyncGenerator[AsyncEngine, None]:
    """Per-test engine: asyncpg connections cannot be shared across event loops."""
    test_engine = create_async_engine(
        str(settings.ASYNC_DATABASE_URI), poolclass=NullPool
    )
    yield test_engine
    await test_engine.dispose()


@pytest_asyncio.fixture
async def session(engine: AsyncEngine) -> AsyncGenerator[AsyncSession, None]:
    factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with factory() as async_session:
        yield async_session


async def _add_document(
    session: AsyncSession,
    owner_id: uuid.UUID,
    upload_dir: Path,
    created_at: datetime,
    status: str = DocumentStatus.COMPLETED.value,
    with_translation: bool = True,
) -> tuple[uuid.UUID, Path]:
    stored = upload_dir / f"{uuid.uuid4().hex}.pdf"
    stored.write_bytes(b"%PDF-1.4")
    document = Document(
        user_id=owner_id,
        original_filename="Kaufvertrag.pdf",
        stored_filename=stored.name,
        file_path=str(stored),
        file_size_bytes=8,
        page_count=1,
        status=status,
        created_at=created_at,
        updated_at=created_at,
    )
    session.add(document)
    await session.flush()
    if with_translation:
        session.add(DocumentTranslation(document_id=document.id, translated_pages=[]))
    session.add(
        Notification(
            user_id=owner_id,
            type=NotificationType.DOCUMENT_TRANSLATED,
            title="Document Translated",
            message="Your document has been translated.",
            action_url=f"/documents/{document.id}",
        )
    )
    await session.commit()
    return document.id, stored


async def _exists(session: AsyncSession, model, **filters) -> bool:
    stmt = select(model)
    for column, value in filters.items():
        stmt = stmt.where(getattr(model, column) == value)
    return (await session.execute(stmt)).first() is not None


@pytest.mark.asyncio
async def test_purge_cascades_and_respects_boundaries(
    session: AsyncSession, owner: User, upload_dir: Path
) -> None:
    expired_id, expired_file = await _add_document(
        session, owner.id, upload_dir, CUTOFF - timedelta(days=1)
    )
    at_cutoff_id, at_cutoff_file = await _add_document(
        session, owner.id, upload_dir, CUTOFF
    )
    fresh_id, fresh_file = await _add_document(
        session, owner.id, upload_dir, NOW - timedelta(days=1)
    )
    processing_id, processing_file = await _add_document(
        session,
        owner.id,
        upload_dir,
        CUTOFF - timedelta(days=5),
        status=DocumentStatus.PROCESSING.value,
    )

    result = await purge_expired_documents(session, retention_days=30, now=NOW)
    session.expire_all()

    assert result.deleted == 1
    assert not expired_file.exists()
    assert not await _exists(session, Document, id=expired_id)
    assert not await _exists(session, DocumentTranslation, document_id=expired_id)
    assert not await _exists(
        session, Notification, action_url=f"/documents/{expired_id}"
    )
    # Exactly at the cutoff, fresh and in-flight documents are kept.
    for kept_id, kept_file in (
        (at_cutoff_id, at_cutoff_file),
        (fresh_id, fresh_file),
        (processing_id, processing_file),
    ):
        assert kept_file.exists()
        assert await _exists(session, Document, id=kept_id)
        assert await _exists(session, DocumentTranslation, document_id=kept_id)


@pytest.mark.asyncio
async def test_purge_batches_past_rows_whose_file_cannot_be_removed(
    session: AsyncSession, owner: User, upload_dir: Path
) -> None:
    created = [CUTOFF - timedelta(days=10 - i) for i in range(5)]
    docs = [
        await _add_document(session, owner.id, upload_dir, ts, with_translation=False)
        for ts in created
    ]
    locked_paths = {str(docs[0][1]), str(docs[3][1])}
    real_remove = retention.os.remove

    def _remove(path: str) -> None:
        if path in locked_paths:
            raise PermissionError("denied")
        real_remove(path)

    with patch("app.services.document_retention_service.os.remove", _remove):
        result = await purge_expired_documents(
            session, retention_days=30, now=NOW, batch_size=2
        )
    session.expire_all()

    assert result.deleted == 3
    assert result.skipped == 2
    for index, (document_id, stored) in enumerate(docs):
        kept = index in (0, 3)
        assert await _exists(session, Document, id=document_id) is kept
        assert stored.exists() is kept


@pytest.mark.asyncio
async def test_run_skips_while_another_purge_holds_the_lock(
    session: AsyncSession, engine: AsyncEngine, owner: User, upload_dir: Path
) -> None:
    document_id, stored = await _add_document(
        session, owner.id, upload_dir, CUTOFF - timedelta(days=1)
    )

    async with engine.connect() as other:
        await other.execute(
            text("SELECT pg_advisory_lock(:key)"), {"key": PURGE_ADVISORY_LOCK_KEY}
        )
        try:
            result = await run_document_retention(session, retention_days=30, now=NOW)
        finally:
            await other.execute(
                text("SELECT pg_advisory_unlock(:key)"),
                {"key": PURGE_ADVISORY_LOCK_KEY},
            )

    assert result.locked is True
    assert stored.exists()
    assert await _exists(session, Document, id=document_id)

    result = await run_document_retention(session, retention_days=30, now=NOW)

    assert result.locked is False
    assert result.deleted == 1
    assert not stored.exists()


async def _add_analysis(
    session: AsyncSession, owner_id: uuid.UUID, created_at: datetime
) -> uuid.UUID:
    analysis = ContractAnalysis(
        user_id=owner_id,
        filename="Kaufvertrag analysis",
        share_id=uuid.uuid4().hex[:12],
        summary="Buyer: Max Mustermann, Hauptstr. 5",
        analyzed_clauses=[],
        created_at=created_at,
        updated_at=created_at,
    )
    session.add(analysis)
    await session.commit()
    return analysis.id


@pytest.mark.asyncio
async def test_purge_contract_analyses_respects_cutoff(
    session: AsyncSession, owner: User
) -> None:
    expired_id = await _add_analysis(session, owner.id, CUTOFF - timedelta(days=1))
    at_cutoff_id = await _add_analysis(session, owner.id, CUTOFF)
    fresh_id = await _add_analysis(session, owner.id, NOW - timedelta(days=1))

    deleted = await purge_expired_contract_analyses(session, retention_days=30, now=NOW)

    assert deleted == 1
    assert not await _exists(session, ContractAnalysis, id=expired_id)
    assert await _exists(session, ContractAnalysis, id=at_cutoff_id)
    assert await _exists(session, ContractAnalysis, id=fresh_id)


@pytest.mark.asyncio
@pytest.mark.usefixtures("upload_dir")
async def test_run_retention_also_purges_contract_analyses(
    session: AsyncSession, owner: User
) -> None:
    expired_id = await _add_analysis(session, owner.id, CUTOFF - timedelta(days=2))

    result = await run_document_retention(session, retention_days=30, now=NOW)

    assert result.contract_analyses_deleted == 1
    assert not await _exists(session, ContractAnalysis, id=expired_id)
