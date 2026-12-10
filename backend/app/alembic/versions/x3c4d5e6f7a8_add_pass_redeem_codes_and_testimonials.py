"""Add pass redeem codes and testimonials (#320)

Revision ID: x3c4d5e6f7a8
Revises: w2b3c4d5e6f7
Create Date: 2026-12-10
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "x3c4d5e6f7a8"
down_revision = "w2b3c4d5e6f7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "pass_redeem_code",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("code", sa.String(32), nullable=False),
        sa.Column("duration_months", sa.Integer(), nullable=False),
        sa.Column("source", sa.String(100), nullable=True),
        sa.Column("note", sa.String(255), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_by_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("user.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "redeemed_by_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("user.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("redeemed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index(
        "ix_pass_redeem_code_code", "pass_redeem_code", ["code"], unique=True
    )
    op.create_index(
        "ix_pass_redeem_code_redeemed_by_id", "pass_redeem_code", ["redeemed_by_id"]
    )

    op.create_table(
        "testimonial",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("user.id", ondelete="CASCADE"),
            nullable=True,
        ),
        sa.Column("quote", sa.Text(), nullable=False),
        sa.Column("display_name", sa.String(80), nullable=False),
        sa.Column("city", sa.String(80), nullable=True),
        sa.Column("country", sa.String(80), nullable=True),
        sa.Column("consent_text", sa.Text(), nullable=False),
        sa.Column("consent_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "is_approved", sa.Boolean(), nullable=False, server_default="false"
        ),
        sa.Column("approved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_testimonial_user_id", "testimonial", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_testimonial_user_id", table_name="testimonial")
    op.drop_table("testimonial")
    op.drop_index("ix_pass_redeem_code_redeemed_by_id", table_name="pass_redeem_code")
    op.drop_index("ix_pass_redeem_code_code", table_name="pass_redeem_code")
    op.drop_table("pass_redeem_code")
