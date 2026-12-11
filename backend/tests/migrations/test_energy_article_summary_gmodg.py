"""Migration z6b8d0f2h4j6: the energy article's summary names the GModG."""

import importlib.util
from collections.abc import Generator
from pathlib import Path
from types import ModuleType

import pytest
from alembic import command
from alembic.config import Config
from sqlmodel import Session, select

from app.models.article import Article

REVISION = "z6b8d0f2h4j6"
PREVIOUS = "y5a7c9e1g3i5"
VERSIONS = Path(__file__).parents[2] / "app" / "alembic" / "versions"


def _module() -> ModuleType:
    path = VERSIONS / f"{REVISION}_energy_article_summary_gmodg.py"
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


def _article(db: Session) -> Article:
    db.expire_all()
    article = db.exec(select(Article).where(Article.slug == FIX.SLUG)).first()
    assert article is not None
    return article


def test_names_the_gmodg_and_restores_the_old_summary(
    db: Session, alembic_cfg: Config
) -> None:
    command.downgrade(alembic_cfg, PREVIOUS)
    article = _article(db)
    assert "GModG" not in (article.meta_description or "")
    assert "GModG" not in (article.excerpt or "")

    command.upgrade(alembic_cfg, REVISION)
    article = _article(db)
    for column, _, new in FIX.ARTICLE_UPDATES:
        assert getattr(article, column) == new
    assert "since 29 July 2026" in (article.meta_description or "")
    assert "since 29 July 2026" in (article.excerpt or "")

    command.downgrade(alembic_cfg, PREVIOUS)
    article = _article(db)
    for column, old, _ in FIX.ARTICLE_UPDATES:
        assert getattr(article, column) == old


def test_leaves_an_edited_summary_alone(db: Session, alembic_cfg: Config) -> None:
    command.downgrade(alembic_cfg, PREVIOUS)
    article = _article(db)
    article.excerpt = "An editor's own excerpt."
    db.add(article)
    db.commit()

    command.upgrade(alembic_cfg, REVISION)
    assert _article(db).excerpt == "An editor's own excerpt."

    # Back to the migrated text, as the rest of the suite expects.
    article = _article(db)
    article.excerpt = FIX.ARTICLE_UPDATES[1][2]
    db.add(article)
    db.commit()
