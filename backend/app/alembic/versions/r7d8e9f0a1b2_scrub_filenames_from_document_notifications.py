"""Remove uploaded filenames from existing document notifications (GDPR)

Document notifications used to quote the uploaded filename, which often
contains personal data and outlives the document. New notifications use
generic texts; this rewrites existing rows to the same texts.

Revision ID: r7d8e9f0a1b2
Revises: p9q1v2i3e4w5
Create Date: 2026-12-09 18:00:00.000000

"""

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic
revision = "r7d8e9f0a1b2"
down_revision = "p9q1v2i3e4w5"
branch_labels = None
depends_on = None

# Copied (not imported) so the migration stays stable if the app constants change.
DOCUMENT_TRANSLATED_MESSAGE = "Your document has been translated."
TRANSLATION_FAILED_MESSAGE = "Your document could not be translated."


def upgrade() -> None:
    rewrite = sa.text(
        "UPDATE notification SET message = :message "
        "WHERE type = CAST(:type AS notificationtype) AND message <> :message"
    )
    op.execute(
        rewrite.bindparams(
            message=DOCUMENT_TRANSLATED_MESSAGE, type="document_translated"
        )
    )
    op.execute(
        rewrite.bindparams(message=TRANSLATION_FAILED_MESSAGE, type="translation_failed")
    )


def downgrade() -> None:
    # Irreversible by design: the original filenames are personal data that
    # must not be restored, and they are no longer available.
    pass
