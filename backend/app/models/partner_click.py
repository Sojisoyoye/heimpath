"""Outbound clicks on affiliate partner cards (task #314)."""

from sqlalchemy import Column, String

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class PartnerClick(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """One click on a partner card, for reconciling with partner reports.

    Holds no personal data: no user, IP address or user agent, only which
    partner card was clicked where and when (``created_at``).
    """

    __tablename__ = "partner_click"

    partner = Column(String(40), nullable=False, index=True)
    category = Column(String(20), nullable=False)
    placement = Column(String(30), nullable=False)
    calculator = Column(String(40), nullable=False)
