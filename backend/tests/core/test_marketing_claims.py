"""Guard marketing numbers against the content actually shipped.

The frontend reads every marketing count from
frontend/src/common/constants/marketing.json. These tests fail when a claim
drifts above what the seed data and journey templates really provide
(misleading-claims risk under UWG). Pure file/module checks — no database.
"""

import importlib.util
import itertools
import json
from pathlib import Path
from types import ModuleType, SimpleNamespace
from typing import Any

from app.seed_glossary import TERMS, _slugify
from app.seed_laws import LAWS
from app.services.journey_service import (
    BUYING_STEP_TEMPLATES_V2,
    _matches_conditions,
)

REPO_ROOT = Path(__file__).resolve().parents[3]
MARKETING_JSON = REPO_ROOT / "frontend/src/common/constants/marketing.json"
ARTICLE_SEED_MIGRATION = (
    REPO_ROOT / "backend/app/alembic/versions/k2g3h4i5j6k7_seed_initial_articles.py"
)

FINANCING_TYPES = ["cash", "mortgage", "mixed"]
PROPERTY_USES = ["live_in", "rent_out"]
RESIDENCY_OPTIONS = [True, False]


def _load_marketing() -> dict[str, Any]:
    return json.loads(MARKETING_JSON.read_text(encoding="utf-8"))


def _load_module(path: Path) -> ModuleType:
    spec = importlib.util.spec_from_file_location(path.stem, path)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _journey_scenarios() -> list[tuple[int, int]]:
    """Return (phase_count, step_count) for every buying questionnaire combo."""
    results = []
    for financing, use, residency in itertools.product(
        FINANCING_TYPES, PROPERTY_USES, RESIDENCY_OPTIONS
    ):
        answers = SimpleNamespace(
            financing_type=financing,
            property_use=use,
            has_german_residency=residency,
        )
        steps = [
            t
            for t in BUYING_STEP_TEMPLATES_V2
            if _matches_conditions(t.conditions, answers)
        ]
        results.append((len({t.phase for t in steps}), len(steps)))
    return results


def test_law_count_matches_seeded_laws() -> None:
    citations = {law["citation"] for law in LAWS}
    assert len(citations) >= _load_marketing()["lawCount"]


def test_glossary_minimum_is_backed_by_seeded_terms() -> None:
    slugs = {_slugify(term["term_de"]) for term in TERMS}
    assert len(slugs) >= _load_marketing()["glossaryTermMinimum"]


def test_article_minimum_is_backed_by_seeded_articles() -> None:
    articles = _load_module(ARTICLE_SEED_MIGRATION).ARTICLES
    slugs = {article["slug"] for article in articles}
    assert len(slugs) >= _load_marketing()["articleMinimum"]


def test_journey_ranges_match_buying_templates() -> None:
    journey = _load_marketing()["journey"]
    scenarios = _journey_scenarios()
    phase_counts = [phases for phases, _ in scenarios]
    step_counts = [steps for _, steps in scenarios]

    assert min(phase_counts) == journey["minPhases"]
    assert max(phase_counts) == journey["maxPhases"]
    assert min(step_counts) == journey["minSteps"]
    assert max(step_counts) == journey["maxSteps"]
