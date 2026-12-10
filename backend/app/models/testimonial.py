"""User testimonials with consent and admin approval (task #320)."""

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import UUID

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Testimonial(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """A quote a user submitted and agreed to have published.

    Only approved testimonials are public. The consent wording shown at
    submission is stored with the row, as proof of consent (GDPR Art. 7(1))
    and to keep real-user claims verifiable (UWG).
    """

    __tablename__ = "testimonial"

    user_id = Column(
        UUID(as_uuid=True),
        ForeignKey("user.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    quote = Column(Text, nullable=False)
    display_name = Column(String(80), nullable=False)
    city = Column(String(80), nullable=True)
    country = Column(String(80), nullable=True)
    consent_text = Column(Text, nullable=False)
    consent_at = Column(DateTime(timezone=True), nullable=False)
    is_approved = Column(Boolean, nullable=False, default=False, server_default="false")
    approved_at = Column(DateTime(timezone=True), nullable=True)
