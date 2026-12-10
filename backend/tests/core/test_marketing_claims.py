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

import pytest

from app.core.config import Settings
from app.seed_glossary import TERMS, _slugify
from app.seed_laws import LAWS
from app.services.calculator_service import STATE_RATES
from app.services.journey_service import (
    BUYING_STEP_TEMPLATES_V3,
    _matches_conditions,
)

REPO_ROOT = Path(__file__).resolve().parents[3]
MARKETING_JSON = REPO_ROOT / "frontend/src/common/constants/marketing.json"
TRANSFER_TAX_STATES_JSON = (
    REPO_ROOT / "frontend/src/common/constants/transferTaxStates.json"
)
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


def _journey_scenarios() -> list[tuple[str, set[str], int]]:
    """Return (property_use, phases, step_count) for every questionnaire combo.

    New buying journeys use the v3 templates, so the marketed ranges describe v3.
    """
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
            for t in BUYING_STEP_TEMPLATES_V3
            if _matches_conditions(t.conditions, answers)
        ]
        phases = {getattr(t.phase, "value", t.phase) for t in steps}
        results.append((use, phases, len(steps)))
    return results


def test_law_count_matches_seeded_laws() -> None:
    citations = {law["citation"] for law in LAWS}
    # Shown as an exact number ("19 German real estate laws"), so must match.
    assert len(citations) == _load_marketing()["lawCount"]["value"]


def test_glossary_minimum_is_backed_by_seeded_terms() -> None:
    slugs = {_slugify(term["term_de"]) for term in TERMS}
    assert len(slugs) >= _load_marketing()["glossaryTermMinimum"]["value"]


def test_article_minimum_is_backed_by_seeded_articles() -> None:
    articles = _load_module(ARTICLE_SEED_MIGRATION).ARTICLES
    slugs = {article["slug"] for article in articles}
    assert len(slugs) >= _load_marketing()["articleMinimum"]["value"]


def test_journey_ranges_match_buying_templates() -> None:
    journey = _load_marketing()["journey"]
    scenarios = _journey_scenarios()
    phase_counts = [len(phases) for _, phases, _ in scenarios]
    step_counts = [steps for _, _, steps in scenarios]

    assert min(phase_counts) == journey["minPhases"]
    assert max(phase_counts) == journey["maxPhases"]
    assert min(step_counts) == journey["minSteps"]
    assert max(step_counts) == journey["maxSteps"]


def test_journey_phase_keys_match_template_order() -> None:
    marketed = [p["key"] for p in _load_marketing()["journey"]["phases"]]
    template_phases = list(
        dict.fromkeys(
            getattr(t.phase, "value", t.phase) for t in BUYING_STEP_TEMPLATES_V3
        )
    )

    assert marketed == template_phases
    assert len(marketed) == _load_marketing()["journey"]["maxPhases"]


def test_investor_only_phases_match_templates() -> None:
    marketed = {
        p["key"] for p in _load_marketing()["journey"]["phases"] if p["isInvestorOnly"]
    }
    live_in_phases = set().union(
        *(phases for use, phases, _ in _journey_scenarios() if use == "live_in")
    )
    rent_out_phases = set().union(
        *(phases for use, phases, _ in _journey_scenarios() if use == "rent_out")
    )

    assert marketed == rent_out_phases - live_in_phases


@pytest.mark.parametrize(
    "key",
    [
        "lawCount",
        "glossaryTermMinimum",
        "articleMinimum",
        "stateCount",
        "journey",
        "pass",
    ],
)
def test_every_metric_names_its_source(key: str) -> None:
    # Decision d of the viral-principles audit: no number without a source.
    source = _load_marketing()[key].get("source", "")
    assert isinstance(source, str) and source.strip()


def test_every_top_level_metric_is_covered() -> None:
    marketing = _load_marketing()
    assert all(
        isinstance(metric, dict) and metric.get("source")
        for metric in marketing.values()
    )


def test_state_count_matches_tax_tables() -> None:
    states = json.loads(TRANSFER_TAX_STATES_JSON.read_text(encoding="utf-8"))
    state_count = _load_marketing()["stateCount"]["value"]

    # Shown as "All 16 German states": both rate tables must cover every state.
    assert state_count == 16
    assert len(STATE_RATES) == state_count
    assert len({state["code"] for state in states}) == state_count
    assert {state["code"] for state in states} == set(STATE_RATES)


def test_pass_price_matches_backend_defaults() -> None:
    # The frontend reads the price from marketing.json (pricing, paywall,
    # JSON-LD); the API serves the settings value. Both must agree.
    marketed = _load_marketing()["pass"]
    assert marketed["priceEur"] == Settings.model_fields["PASS_PRICE_EUR"].default
    assert (
        marketed["durationMonths"]
        == Settings.model_fields["PASS_DURATION_MONTHS"].default
    )
