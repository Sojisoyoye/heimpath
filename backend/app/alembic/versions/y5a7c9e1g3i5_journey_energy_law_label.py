"""Name the building energy law GModG in journey steps

Revision ID: y5a7c9e1g3i5
Revises: x4z6b8d0f2h4
Create Date: 2026-12-11

Journey steps copy related_laws from their template when a journey is
generated. Steps created before this change still cite "GEG
(Gebäudeenergiegesetz)" or the even older "EnEV (Energieeinsparverordnung)",
repealed in 2020. Since 29 July 2026 the law is the Gebäudemodernisierungsgesetz
(GModG), as the templates now say.

Only exact matches inside related_laws are replaced; other entries keep their
order. Downgrade maps the new label back to the GEG label, so steps that
cited the EnEV come back as GEG.
"""

import sqlalchemy as sa
from alembic import op

revision = "y5a7c9e1g3i5"
down_revision = "x4z6b8d0f2h4"
branch_labels = None
depends_on = None

NEW_LABEL = "GModG (Gebäudemodernisierungsgesetz)"
OLD_LABELS = ["GEG (Gebäudeenergiegesetz)", "EnEV (Energieeinsparverordnung)"]

_REPLACE_SQL = sa.text(
    """
    UPDATE journey_step
    SET related_laws = (
        SELECT jsonb_agg(
            CASE WHEN elem #>> '{}' = ANY(:old_labels)
                 THEN to_jsonb(CAST(:new_label AS text))
                 ELSE elem END
            ORDER BY position
        )
        FROM jsonb_array_elements(related_laws) WITH ORDINALITY AS t(elem, position)
    )
    WHERE jsonb_typeof(related_laws) = 'array'
      AND related_laws ?| CAST(:old_labels AS text[])
    """
)


def _replace(old_labels: list[str], new_label: str) -> None:
    op.get_bind().execute(
        _REPLACE_SQL, {"old_labels": old_labels, "new_label": new_label}
    )


def upgrade() -> None:
    _replace(OLD_LABELS, NEW_LABEL)


def downgrade() -> None:
    _replace([NEW_LABEL], OLD_LABELS[0])
