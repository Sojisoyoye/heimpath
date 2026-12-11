"""Check and stamp the Learn content catalogues (app/content_i18n, task #323).

Reads the English content from the database the app is configured for
(settings / .env), so run it against a database with current content.
Run from backend/:

    uv run python scripts/content_i18n.py check [--type glossary] [--language de] [--strict]
    uv run python scripts/content_i18n.py stamp --type glossary [--key SLUG ...]

check  Lists, per content type, rows without an entry (missing), entries whose
       source_hash no longer matches the English row (stale) and entries for
       keys no row has (unknown) or with fields the type does not translate
       (invalid). Exits 1 on unknown or invalid entries; with --strict also on
       stale ones. Missing entries never fail: untranslated rows show in English.
stamp  Writes the current source_hash into entries (all entries of the type,
       or only --key ones). Only stamp after a person has confirmed that the
       translation says the same as the current English text: stamping a
       stale entry makes its old translation visible again.
"""

import argparse
import json
import sys
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, cast, get_args

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.content_i18n import (  # noqa: E402
    CATALOGUE_DIR,
    SOURCE_HASH,
    SPECS,
    ContentType,
    row_key,
    source_hash,
)

CONTENT_TYPES: tuple[ContentType, ...] = get_args(ContentType)


@dataclass
class Report:
    """What `check` found for one content type."""

    content_type: ContentType
    translated: list[str] = field(default_factory=list)
    missing: list[str] = field(default_factory=list)
    stale: list[str] = field(default_factory=list)
    unknown: list[str] = field(default_factory=list)
    invalid: list[str] = field(default_factory=list)

    def failed(self, *, strict: bool = False) -> bool:
        return bool(self.unknown or self.invalid or (strict and self.stale))


def catalogue_path(language: str, content_type: ContentType) -> Path:
    return CATALOGUE_DIR / language / f"{content_type}.json"


def load_entries(path: Path) -> dict[str, dict[str, Any]]:
    if not path.is_file():
        return {}
    data: dict[str, dict[str, Any]] = json.loads(path.read_text(encoding="utf-8"))
    return data


def write_entries(path: Path, entries: dict[str, dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(entries, ensure_ascii=False, indent=2)
    path.write_text(text + "\n", encoding="utf-8")


def _invalid_fields(content_type: ContentType, entry: dict[str, Any]) -> list[str]:
    spec = SPECS[content_type]
    children = {c.relation: c for c in spec.children}
    allowed = {SOURCE_HASH, *spec.fields, *children}
    bad = [k for k in entry if k not in allowed]
    for relation, child in children.items():
        for key, child_entry in (entry.get(relation) or {}).items():
            bad += [
                f"{relation}.{key}.{k}" for k in child_entry if k not in child.fields
            ]
    return bad


def check(
    content_type: ContentType,
    rows: Iterable[object],
    entries: dict[str, dict[str, Any]],
) -> Report:
    """Compare a catalogue's entries with the current English rows."""
    report = Report(content_type)
    hashes = {
        row_key(content_type, row): source_hash(content_type, row) for row in rows
    }
    for key, current in sorted(hashes.items()):
        entry = entries.get(key)
        if entry is None:
            report.missing.append(key)
        elif entry.get(SOURCE_HASH) != current:
            report.stale.append(key)
        else:
            report.translated.append(key)
    report.unknown = sorted(k for k in entries if k not in hashes)
    for key, entry in sorted(entries.items()):
        report.invalid += [f"{key}: {f}" for f in _invalid_fields(content_type, entry)]
    return report


def stamp(
    content_type: ContentType,
    rows: Iterable[object],
    entries: dict[str, dict[str, Any]],
    keys: Sequence[str] = (),
) -> list[str]:
    """Set source_hash of the entries (all, or ``keys``) to the current
    English rows' hashes. Returns the keys whose hash changed. Raises
    KeyError for a requested key without an entry or without a row."""
    hashes = {
        row_key(content_type, row): source_hash(content_type, row) for row in rows
    }
    targets = list(keys) or list(entries)
    changed = []
    for key in targets:
        if key not in entries:
            raise KeyError(f"{content_type}: no entry for {key!r}")
        if key not in hashes:
            raise KeyError(f"{content_type}: no row for {key!r}")
        if entries[key].get(SOURCE_HASH) != hashes[key]:
            # Keep source_hash first so entries read the same everywhere.
            rest = {k: v for k, v in entries[key].items() if k != SOURCE_HASH}
            entries[key] = {SOURCE_HASH: hashes[key], **rest}
            changed.append(key)
    return changed


def load_rows(content_type: ContentType) -> list[object]:  # pragma: no cover
    """All rows of a content type from the configured database."""
    from sqlalchemy import select
    from sqlalchemy.orm import selectinload
    from sqlmodel import Session

    from app.core.db import engine
    from app.models.article import Article
    from app.models.glossary import GlossaryTerm
    from app.models.legal import Law

    statements: dict[ContentType, Any] = {
        "glossary": select(GlossaryTerm),
        "laws": select(Law).options(
            selectinload(Law.court_rulings), selectinload(Law.state_variations)
        ),
        "articles": select(Article),
    }
    with Session(engine) as session:
        rows = list(session.execute(statements[content_type]).scalars().all())
        session.expunge_all()
    return rows


def _print_report(report: Report) -> None:
    print(  # noqa: T201
        f"{report.content_type}: {len(report.translated)} up to date, "
        f"{len(report.missing)} missing, {len(report.stale)} stale, "
        f"{len(report.unknown)} unknown, {len(report.invalid)} invalid"
    )
    for label in ("stale", "unknown", "invalid", "missing"):
        for key in getattr(report, label):
            print(f"  {label}: {key}")  # noqa: T201


def main(argv: Sequence[str] | None = None) -> int:  # pragma: no cover
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("command", choices=("check", "stamp"))
    parser.add_argument("--type", dest="types", action="append", choices=CONTENT_TYPES)
    parser.add_argument("--language", default="de")
    parser.add_argument("--key", dest="keys", action="append", default=[])
    parser.add_argument("--strict", action="store_true")
    args = parser.parse_args(argv)

    if args.command == "stamp" and (not args.types or len(args.types) != 1):
        parser.error("stamp needs exactly one --type")
    types = cast(list[ContentType], args.types or list(CONTENT_TYPES))

    failed = False
    for content_type in types:
        path = catalogue_path(args.language, content_type)
        entries = load_entries(path)
        rows = load_rows(content_type)
        if args.command == "check":
            report = check(content_type, rows, entries)
            _print_report(report)
            failed |= report.failed(strict=args.strict)
        else:
            changed = stamp(content_type, rows, entries, args.keys)
            if changed:
                write_entries(path, entries)
            print(f"{content_type}: stamped {len(changed)} entries")  # noqa: T201
            for key in changed:
                print(f"  {key}")  # noqa: T201
    return 1 if failed else 0


if __name__ == "__main__":  # pragma: no cover
    sys.exit(main())
