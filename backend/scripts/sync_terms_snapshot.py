"""Regenerate app/legal/terms.html from frontend/src/routes/terms.tsx.

Run from backend/: python scripts/sync_terms_snapshot.py
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.legal.terms_snapshot import SNAPSHOT, TERMS_TSX, render_snapshot  # noqa: E402

if __name__ == "__main__":
    SNAPSHOT.write_text(render_snapshot(TERMS_TSX.read_text(encoding="utf-8")))
    print(f"wrote {SNAPSHOT}")  # noqa: T201
