"""Migration a483d1ca713b: professionals' languages become ISO 639-1 codes."""

import importlib.util
import uuid
from collections.abc import Generator
from pathlib import Path
from types import ModuleType

import pytest
import sqlalchemy as sa
from alembic import command
from alembic.config import Config
from sqlmodel import Session

REVISION = "a483d1ca713b"
PREVIOUS = "6cff656f43e2"
VERSIONS = Path(__file__).parents[2] / "app" / "alembic" / "versions"


def _module() -> ModuleType:
    path = VERSIONS / f"{REVISION}_professional_content_i18n.py"
    spec = importlib.util.spec_from_file_location(REVISION, path)
    assert spec is not None
    assert spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


MIGRATION = _module()


@pytest.mark.parametrize(
    ("text", "codes", "unknown"),
    [
        ("German, English, Hindi", ["de", "en", "hi"], []),
        ("Deutsch; Englisch / Türkisch", ["de", "en", "tr"], []),
        ("english and FRENCH", ["en", "fr"], []),
        ("Deutsch und Spanisch & Mandarin", ["de", "es", "zh"], []),
        ("de, en, German", ["de", "en"], []),
        (
            "German, Klingon, Swiss German",
            ["de", "Klingon", "Swiss German"],
            [
                "Klingon",
                "Swiss German",
            ],
        ),
        ("", [], []),
        (None, [], []),
    ],
)
def test_parse_languages(
    text: str | None, codes: list[str], unknown: list[str]
) -> None:
    assert MIGRATION.parse_languages(text) == (codes, unknown)


def test_format_languages_for_the_downgrade() -> None:
    assert MIGRATION.format_languages(["de", "en", "Klingon"]) == (
        "German, English, Klingon"
    )
    assert MIGRATION.format_languages(None) == ""


@pytest.fixture
def alembic_cfg(monkeypatch: pytest.MonkeyPatch) -> Generator[Config, None, None]:
    # Later migrations (the pass ledger, #312) refuse to drop payment records
    # unless told to; this test database holds only test data.
    monkeypatch.setenv("ALLOW_PASS_LEDGER_DROP", "1")
    cfg = Config("alembic.ini")
    yield cfg
    command.upgrade(cfg, "head")


def test_upgrade_converts_existing_rows_and_keeps_unknowns(
    db: Session, alembic_cfg: Config
) -> None:
    db.commit()
    command.downgrade(alembic_cfg, PREVIOUS)
    professional_id = uuid.uuid4()
    db.execute(
        sa.text(
            "INSERT INTO professional (id, name, type, city, languages, "
            "is_verified, average_rating, review_count, click_count, "
            "created_at, updated_at) VALUES (:id, 'Migration Test', 'lawyer', "
            "'Bonn', 'Deutsch, English, Hindi, Klingon', true, 0, 0, 0, "
            "now(), now())"
        ),
        {"id": professional_id},
    )
    db.commit()

    command.upgrade(alembic_cfg, REVISION)

    languages = db.execute(
        sa.text("SELECT languages FROM professional WHERE id = :id"),
        {"id": professional_id},
    ).scalar_one()
    db.commit()  # release the read lock before the next schema change
    assert languages == ["de", "en", "hi", "Klingon"]

    command.downgrade(alembic_cfg, PREVIOUS)
    text = db.execute(
        sa.text("SELECT languages FROM professional WHERE id = :id"),
        {"id": professional_id},
    ).scalar_one()
    db.commit()
    assert text == "German, English, Hindi, Klingon"

    command.upgrade(alembic_cfg, "head")
    db.execute(
        sa.text("DELETE FROM professional WHERE id = :id"), {"id": professional_id}
    )
    db.commit()
