"""Regenerate app/legal/terms.html from the English terms text (frontend legal.json).

Run from backend/: python scripts/sync_terms_snapshot.py
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.legal.terms_snapshot import (  # noqa: E402
    SNAPSHOT,
    TERMS_SOURCE,
    render_snapshot,
)

if __name__ == "__main__":
    SNAPSHOT.write_text(render_snapshot(TERMS_SOURCE.read_text(encoding="utf-8")))
    print(f"wrote {SNAPSHOT}")  # noqa: T201
