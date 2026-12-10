"""Email leads from the checklist lead magnet (task #315)."""

from sqlalchemy import Column, DateTime, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Lead(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Someone who asked for the checklist and agreed to occasional emails.

    Double opt-in: the lead only counts (and only gets marketing email) once
    ``confirmed_at`` is set from the link in the confirmation email. The
    consent wording and both timestamps are kept as proof of consent.
    """

    __tablename__ = "lead"

    # Stored lower-case.
    email = Column(String(255), nullable=False, unique=True, index=True)
    # Where the form was shown, e.g. "checklist_page".
    source = Column(String(50), nullable=False)
    consent_text = Column(Text, nullable=False)
    consent_at = Column(DateTime(timezone=True), nullable=False)
    confirmed_at = Column(DateTime(timezone=True), nullable=True)
    unsubscribed_at = Column(DateTime(timezone=True), nullable=True)
    # utm_source / utm_medium / utm_campaign from the landing URL, if any.
    utm = Column(JSONB, nullable=True)
    # Language of the page the form was on ("en" | "de"), for the emails.
    language = Column(String(5), nullable=False, server_default="en", default="en")
    # Set when someone with this email has (or creates) an account.
    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("user.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
