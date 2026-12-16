"""add user.password_changed_at

Access and refresh tokens issued before this time are rejected, so a
password change or reset signs the account out everywhere. NULL (all
existing users) means no token has been revoked this way.

Revision ID: b7c4e2a91d05
Revises: 3f688d9d5981
Create Date: 2026-12-16 10:00:00.000000

"""

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision = "b7c4e2a91d05"
down_revision = "3f688d9d5981"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "user",
        sa.Column("password_changed_at", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade():
    op.drop_column("user", "password_changed_at")
