"""Admin-issued redeem codes for a free HeimPath Pass (task #320)."""

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import UUID

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class PassRedeemCode(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """A single-use code that grants a free pass, e.g. for beta testers.

    Redeeming writes a zero-amount row to the ``pass_purchase`` ledger, so
    the free period stacks with paid passes like any other purchase.
    """

    __tablename__ = "pass_redeem_code"

    # Stored upper-case, e.g. "BETA-7K2M-Q9XD".
    code = Column(String(32), nullable=False, unique=True, index=True)
    duration_months = Column(Integer, nullable=False, default=6)
    # Where the code was handed out (e.g. "reddit", "relocation-agency-x").
    source = Column(String(100), nullable=True)
    note = Column(String(255), nullable=True)
    # The code cannot be redeemed after this moment; NULL = no deadline.
    expires_at = Column(DateTime(timezone=True), nullable=True)
    created_by_id = Column(
        UUID(as_uuid=True),
        ForeignKey("user.id", ondelete="SET NULL"),
        nullable=True,
    )
    redeemed_by_id = Column(
        UUID(as_uuid=True),
        ForeignKey("user.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    redeemed_at = Column(DateTime(timezone=True), nullable=True)
