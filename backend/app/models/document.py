"""Document translation database models."""

from enum import Enum as PyEnum

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import ENUM as PgEnum
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.ext.mutable import MutableList
from sqlalchemy.orm import relationship

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class DocumentType(str, PyEnum):
    """Types of German real estate documents."""

    KAUFVERTRAG = "kaufvertrag"
    MIETVERTRAG = "mietvertrag"
    EXPOSE = "expose"
    NEBENKOSTENABRECHNUNG = "nebenkostenabrechnung"
    GRUNDBUCHAUSZUG = "grundbuchauszug"
    TEILUNGSERKLAERUNG = "teilungserklaerung"
    HAUSGELDABRECHNUNG = "hausgeldabrechnung"
    WOHNUNGSGRUNDRISS = "wohnungsgrundriss"
    WEG_PROTOKOLL = "weg_protokolle"
    UNKNOWN = "unknown"


class DocumentStatus(str, PyEnum):
    """Processing status for uploaded documents."""

    UPLOADED = "uploaded"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


# PostgreSQL enum definitions (created by migration)
_document_type_enum = PgEnum(
    "kaufvertrag",
    "mietvertrag",
    "expose",
    "nebenkostenabrechnung",
    "grundbuchauszug",
    "teilungserklaerung",
    "hausgeldabrechnung",
    "wohnungsgrundriss",
    "weg_protokolle",
    "unknown",
    name="documenttype",
    create_type=False,
)
_document_status_enum = PgEnum(
    "uploaded",
    "processing",
    "completed",
    "failed",
    name="documentstatus",
    create_type=False,
)


class Document(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """
    Document database model.

    Represents an uploaded German real estate document for translation.
    """

    __tablename__ = "document"

    # Owner
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("user.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # Optional link to a journey step
    journey_step_id = Column(
        UUID(as_uuid=True),
        ForeignKey("journey_step.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    # File metadata
    original_filename = Column(String(500), nullable=False)
    stored_filename = Column(String(500), nullable=False)
    file_path = Column(String(1000), nullable=False)
    file_size_bytes = Column(Integer, nullable=False)
    page_count = Column(Integer, nullable=False, default=0)

    # Classification
    document_type = Column(
        _document_type_enum, nullable=False, default=DocumentType.UNKNOWN.value
    )

    # Processing state
    status = Column(
        _document_status_enum, nullable=False, default=DocumentStatus.UPLOADED.value
    )
    error_message = Column(Text, nullable=True)

    # Celery task tracking
    celery_task_id = Column(String(50), nullable=True)  # Celery UUIDs are 36 chars
    processing_attempt = Column(Integer, nullable=False, default=0, server_default="0")

    # Notification delivery tracking (for retry on failure)
    notification_failure_count = Column(
        Integer, nullable=False, default=0, server_default="0"
    )
    notification_retry_at = Column(DateTime(timezone=True), nullable=True)

    # Sharing
    share_id = Column(String(12), unique=True, index=True, nullable=True)

    # Relationships
    translation = relationship(
        "DocumentTranslation",
        back_populates="document",
        uselist=False,
        cascade="all, delete-orphan",
        # The FK has ON DELETE CASCADE: let the database remove the translation
        # instead of loading its large JSONB payload just to delete it.
        passive_deletes=True,
    )


class DocumentTranslation(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """
    Document translation database model.

    Stores translated content, detected clauses, and risk warnings
    for a processed document.
    """

    __tablename__ = "document_translation"

    # Foreign key to document (one-to-one)
    document_id = Column(
        UUID(as_uuid=True),
        ForeignKey("document.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )

    # Translation metadata
    source_language = Column(String(10), nullable=False, default="de")
    target_language = Column(String(10), nullable=False, default="en")
    # Language of the AI analyses (clause risk reasons, Kaufvertrag and
    # document-type analyses). The page translation stays German -> English
    # (target_language); rows from before the column existed are English.
    language = Column(String(5), nullable=False, default="en", server_default="en")

    # Translation content (JSON)
    translated_pages = Column(
        MutableList.as_mutable(JSONB), nullable=False, default=list
    )
    clauses_detected = Column(
        MutableList.as_mutable(JSONB), nullable=False, default=list
    )
    risk_warnings = Column(MutableList.as_mutable(JSONB), nullable=False, default=list)

    # AI analysis (Kaufvertrag only)
    kaufvertrag_analysis = Column(JSONB, nullable=True, default=None)

    # AI analysis for other document types
    type_analysis = Column(JSONB, nullable=True, default=None)

    # Linked glossary terms (populated at processing time)
    glossary_links = Column(MutableList.as_mutable(JSONB), nullable=True, default=None)

    # Confidence gating — set during processing when avg confidence < threshold
    requires_manual_review = Column(
        Boolean,
        nullable=False,
        default=False,
        server_default="false",
    )
    translation_confidence_score = Column(Float, nullable=True)

    # Coverage — fraction of pages actually translated (0.0–1.0). Values < 1.0
    # indicate Azure returned fewer results than submitted (placeholder pages).
    # Documents with coverage below TRANSLATION_COVERAGE_THRESHOLD are marked
    # FAILED rather than COMPLETED, so this field is always >= the threshold
    # on successfully completed documents.
    partial_translation_coverage = Column(Float, nullable=True)

    # Timing
    processing_started_at = Column(DateTime(timezone=True), nullable=True)
    processing_completed_at = Column(DateTime(timezone=True), nullable=True)

    # Relationship
    document = relationship("Document", back_populates="translation")
