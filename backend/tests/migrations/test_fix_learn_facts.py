"""Migration r5t7v9x1z3b5: factual corrections in the seeded articles and laws."""

import importlib.util
from collections.abc import Generator
from pathlib import Path
from types import ModuleType

import pytest
from alembic import command
from alembic.config import Config
from sqlmodel import Session, select

from app.models.article import Article
from app.models.legal import CourtRuling, Law
from app.seed_laws import seed_laws

REVISION = "r5t7v9x1z3b5"
PREVIOUS = "p4r6t8v1x3z5"
NOTARY = "understanding-german-notary-process"
VERSIONS = Path(__file__).parents[2] / "app" / "alembic" / "versions"


def _module() -> ModuleType:
    path = VERSIONS / f"{REVISION}_fix_learn_facts.py"
    spec = importlib.util.spec_from_file_location(REVISION, path)
    assert spec is not None
    assert spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


FIX = _module()


@pytest.fixture
def alembic_cfg(monkeypatch: pytest.MonkeyPatch) -> Generator[Config, None, None]:
    # Later migrations (the pass ledger, #312) refuse to drop payment records
    # unless told to; this test database holds only test data.
    monkeypatch.setenv("ALLOW_PASS_LEDGER_DROP", "1")
    cfg = Config("alembic.ini")
    yield cfg
    command.upgrade(cfg, "head")


def _article(db: Session, slug: str) -> Article:
    db.expire_all()
    article = db.exec(select(Article).where(Article.slug == slug)).first()
    assert article is not None
    return article


def _law(db: Session, citation: str) -> Law:
    db.expire_all()
    law = db.exec(select(Law).where(Law.citation == citation)).first()
    assert law is not None
    return law


def _old_law_text(db: Session, citation: str) -> None:
    """Put the pre-fix English text back into a seeded law."""
    law = _law(db, citation)
    for cit, column, old, new in FIX.LAW_REPLACEMENTS:
        if cit == citation:
            setattr(law, column, getattr(law, column).replace(new, old))
    db.add(law)
    db.commit()


def test_corrects_articles_and_restores_them(db: Session, alembic_cfg: Config) -> None:
    command.downgrade(alembic_cfg, PREVIOUS)
    article = _article(db, NOTARY)
    assert "Both parties sign each page" in article.content
    old_takeaway = FIX.TAKEAWAY_REPLACEMENTS[0][1]
    assert old_takeaway in article.key_takeaways

    command.upgrade(alembic_cfg, REVISION)
    article = _article(db, NOTARY)
    assert "Both parties sign each page" not in article.content
    assert "§ 13 BeurkG" in article.content
    assert old_takeaway not in article.key_takeaways
    assert FIX.TAKEAWAY_REPLACEMENTS[0][2] in article.key_takeaways

    command.downgrade(alembic_cfg, PREVIOUS)
    assert "Both parties sign each page" in _article(db, NOTARY).content


def test_corrects_seeded_laws_and_removes_rulings(
    db: Session, alembic_cfg: Config
) -> None:
    seed_laws(db)
    command.downgrade(alembic_cfg, PREVIOUS)
    _old_law_text(db, "§ 656c BGB")

    command.upgrade(alembic_cfg, REVISION)
    law = _law(db, "§ 656c BGB")
    assert law.title_de == "Lohnanspruch bei Tätigkeit für beide Parteien"
    assert "both must pay the same commission" in law.one_line_summary
    rulings = db.exec(
        select(CourtRuling).where(CourtRuling.case_number == "V ZR 18/19")
    ).all()
    assert rulings == []

    command.downgrade(alembic_cfg, PREVIOUS)
    db.expire_all()
    law = _law(db, "§ 656c BGB")
    assert law.title_de == "Vereinbarungen über die Teilung der Maklerprovision"
    restored = db.exec(
        select(CourtRuling).where(CourtRuling.case_number == "V ZR 18/19")
    ).all()
    assert len(restored) == 1
    assert restored[0].law_id == _law(db, "§ 433 BGB").id
