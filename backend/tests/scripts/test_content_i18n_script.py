"""Tests for backend/scripts/content_i18n.py (check and stamp)."""

import copy
import sys
from pathlib import Path

import pytest

# Make the scripts directory importable
sys.path.insert(0, str(Path(__file__).parent.parent.parent / "scripts"))

from content_i18n import check, load_entries, stamp, write_entries  # noqa: E402

from app.content_i18n import CATALOGUE_DIR, catalogue, source_hash  # noqa: E402
from app.seed_glossary import TERMS, _slugify  # noqa: E402
from app.seed_glossary_deep_dives import DEEP_DIVES  # noqa: E402

ROWS = [
    {
        **t,
        "slug": _slugify(t["term_de"]),
        "deep_dive": DEEP_DIVES.get(_slugify(t["term_de"])),
    }
    for t in TERMS
]


def _entries() -> dict:
    return copy.deepcopy(catalogue("de", "glossary"))


def test_glossary_catalogue_passes_check() -> None:
    report = check("glossary", ROWS, _entries())
    assert len(report.translated) == len(ROWS)
    assert report.missing == report.stale == report.unknown == report.invalid == []
    assert not report.failed(strict=True)


def test_check_reports_missing_stale_unknown_and_invalid() -> None:
    entries = _entries()
    del entries["notar"]
    entries["grundbuch"]["source_hash"] = "0" * 16
    entries["no-such-term"] = {"source_hash": "x", "definition_short": "?"}
    entries["kaution"]["definiton_short"] = "typo"
    entries["hausgeld"]["deep_dive"] = {**entries["hausgeld"]["deep_dive"]}

    report = check("glossary", ROWS, entries)

    assert report.missing == ["notar"]
    assert report.stale == ["grundbuch"]
    assert report.unknown == ["no-such-term"]
    assert report.invalid == ["kaution: definiton_short"]
    assert report.failed()


def test_stale_entries_fail_only_in_strict_mode() -> None:
    entries = _entries()
    entries["grundbuch"]["source_hash"] = "0" * 16
    report = check("glossary", ROWS, entries)
    assert not report.failed()
    assert report.failed(strict=True)


def test_check_flags_unknown_child_fields_of_laws() -> None:
    law = {"citation": "§ 1 X", "court_rulings": [], "state_variations": []}
    entries = {
        "§ 1 X": {
            "source_hash": source_hash("laws", law),
            "court_rulings": {"V ZR 1/24": {"title": "Titel", "court_name": "BGH"}},
        }
    }
    report = check("laws", [law], entries)
    assert report.invalid == ["§ 1 X: court_rulings.V ZR 1/24.court_name"]


def test_stamp_updates_only_changed_hashes() -> None:
    entries = _entries()
    entries["grundbuch"]["source_hash"] = "0" * 16
    entries["notar"]["source_hash"] = "1" * 16

    assert stamp("glossary", ROWS, entries, ["grundbuch"]) == ["grundbuch"]
    assert entries["grundbuch"]["source_hash"] == _entries()["grundbuch"]["source_hash"]
    assert entries["notar"]["source_hash"] == "1" * 16

    assert stamp("glossary", ROWS, entries) == ["notar"]
    assert check("glossary", ROWS, entries).stale == []


def test_stamp_refuses_keys_without_entry_or_row() -> None:
    entries = _entries()
    with pytest.raises(KeyError):
        stamp("glossary", ROWS, entries, ["no-such-term"])
    entries["no-such-term"] = {"source_hash": "x"}
    with pytest.raises(KeyError):
        stamp("glossary", ROWS, entries, ["no-such-term"])


def test_write_entries_round_trips(tmp_path: Path) -> None:
    path = tmp_path / "de" / "glossary.json"
    write_entries(path, _entries())
    assert load_entries(path) == _entries()
    committed = CATALOGUE_DIR / "de" / "glossary.json"
    assert path.read_text(encoding="utf-8") == committed.read_text(encoding="utf-8")
    assert load_entries(tmp_path / "missing.json") == {}
