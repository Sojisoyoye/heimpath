"""Add drip_enrollment table for the lead email sequence (#316)

Revision ID: a5e6f7a8b9c0
Revises: y4d5e6f7a8b9
Create Date: 2026-12-10
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "a5e6f7a8b9c0"
down_revision = "y4d5e6f7a8b9"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "drip_enrollment",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "lead_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("lead.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("sequence", sa.String(50), nullable=False),
        sa.Column("step", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("next_send_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_sent_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("stopped_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("stop_reason", sa.String(30), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint(
            "lead_id", "sequence", name="uq_drip_enrollment_lead_sequence"
        ),
    )
    op.create_index("ix_drip_enrollment_lead_id", "drip_enrollment", ["lead_id"])
    op.create_index(
        "ix_drip_enrollment_next_send_at", "drip_enrollment", ["next_send_at"]
    )


def downgrade() -> None:
    op.drop_index("ix_drip_enrollment_next_send_at", table_name="drip_enrollment")
    op.drop_index("ix_drip_enrollment_lead_id", table_name="drip_enrollment")
    op.drop_table("drip_enrollment")
