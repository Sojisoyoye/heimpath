"""Migration x4z6b8d0f2h4: GModG boiler duty, § 34c GewO insurance, Sonderumlage risk."""

import importlib.util
from collections.abc import Generator
from pathlib import Path
from types import ModuleType

import pytest
from alembic import command
from alembic.config import Config
from sqlmodel import Session, select

from app.models.article import Article
from app.models.glossary import GlossaryTerm
from app.models.legal import Law
from app.seed_glossary import seed_glossary
from app.seed_laws import seed_laws

REVISION = "x4z6b8d0f2h4"
PREVIOUS = "u7w9y1a3c5e7"
ENERGY = "energy-efficiency-requirements-buildings"
RENOVATION = "renovation-costs-budgeting-guide"
VERSIONS = Path(__file__).parents[2] / "app" / "alembic" / "versions"


def _module() -> ModuleType:
    path = VERSIONS / f"{REVISION}_fix_remaining_facts.py"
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


def _term(db: Session, slug: str) -> GlossaryTerm:
    db.expire_all()
    term = db.exec(select(GlossaryTerm).where(GlossaryTerm.slug == slug)).first()
    assert term is not None
    return term


def test_corrects_energy_articles_and_restores_them(
    db: Session, alembic_cfg: Config
) -> None:
    command.downgrade(alembic_cfg, PREVIOUS)
    assert "Energieberater" in _article(db, ENERGY).content
    assert "Energieberater" in _article(db, RENOVATION).content

    command.upgrade(alembic_cfg, REVISION)
    energy = _article(db, ENERGY).content
    renovation = _article(db, RENOVATION).content
    assert "Energieberater" not in energy
    assert "Energieberater" not in renovation
    assert energy.count("GModG") == 2
    assert "abolished the former duty to replace certain oil and gas" in energy
    assert "29 July 2026" in renovation
    assert "- Insulate exposed heating and hot water pipes" in renovation

    command.downgrade(alembic_cfg, PREVIOUS)
    assert "Energieberater" in _article(db, ENERGY).content
    assert "GModG" not in _article(db, RENOVATION).content


def test_corrects_agent_licence_law_and_glossary_risk(
    db: Session, alembic_cfg: Config
) -> None:
    seed_laws(db)
    seed_glossary(db)
    command.downgrade(alembic_cfg, PREVIOUS)
    law = _law(db, "§ 34c GewO")
    assert "adequate professional indemnity insurance" in law.detailed_explanation
    assert "insurance coverage" in (law.buyer_implications or "")
    risks = (_term(db, "sonderumlage").deep_dive or {})["risks"]
    assert FIX.DEEP_DIVE_RISK_REPLACEMENTS[0][1] in risks

    command.upgrade(alembic_cfg, REVISION)
    law = _law(db, "§ 34c GewO")
    assert "do not have to prove professional indemnity" in law.detailed_explanation
    assert "abolished on 24 July 2026" in law.detailed_explanation
    assert "insurance" not in (law.buyer_implications or "")
    assert "insurance" not in (law.real_world_example or "")
    deep_dive = _term(db, "sonderumlage").deep_dive or {}
    assert FIX.DEEP_DIVE_RISK_REPLACEMENTS[0][2] in deep_dive["risks"]
    assert len(deep_dive["risks"]) == 4
    assert deep_dive["example"]
