"""Email drip sequence enrollments for confirmed leads (task #316)."""

from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import UUID

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class DripEnrollment(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Where one lead is in one email sequence.

    Only leads who confirmed the double opt-in are enrolled. An account
    without a confirmed lead gets no drip emails: signing up is not consent
    to marketing email. A lead has at most one enrollment per sequence,
    which is the dedupe by email (the lead's email is unique).

    ``step`` is the number of emails already sent. The scheduler job sends
    step ``step`` when ``next_send_at`` has passed, then moves it forward.
    """

    __tablename__ = "drip_enrollment"
    __table_args__ = (
        UniqueConstraint(
            "lead_id", "sequence", name="uq_drip_enrollment_lead_sequence"
        ),
    )

    lead_id = Column(
        UUID(as_uuid=True),
        ForeignKey("lead.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    sequence = Column(String(50), nullable=False)
    step = Column(Integer, nullable=False, default=0)
    next_send_at = Column(DateTime(timezone=True), nullable=True, index=True)
    last_sent_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    stopped_at = Column(DateTime(timezone=True), nullable=True)
    # "unsubscribed" or "pass_holder".
    stop_reason = Column(String(30), nullable=True)
