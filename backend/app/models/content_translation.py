"""Cache of machine translations of user-written content (task #323)."""

from sqlalchemy import Column, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class ContentTranslation(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """One text translated into one language, keyed by a hash of the source.

    When the source text changes its hash changes, so the next view
    translates it again. ``translated_text`` is NULL when the source was
    already in ``target_language``: nothing to show, and nothing to ask again.
    """

    __tablename__ = "content_translation"

    # "professional_description" or "professional_review"
    source_type = Column(String(50), nullable=False)
    source_id = Column(UUID(as_uuid=True), nullable=False)
    target_language = Column(String(8), nullable=False)
    # SHA-256 hex digest of the source text
    source_hash = Column(String(64), nullable=False)
    # ISO 639-1 code the model detected for the source, when it said
    source_language = Column(String(8), nullable=True)
    translated_text = Column(Text, nullable=True)

    __table_args__ = (
        UniqueConstraint(
            "source_type",
            "source_id",
            "target_language",
            "source_hash",
            name="uq_content_translation_source",
        ),
    )
