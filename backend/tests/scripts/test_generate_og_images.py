"""The committed static OG images match the frontend's page data.

Regenerates every image and the manifest into a temp dir and compares them
with the committed ones, so a change to transferTaxStates.json,
cityGuides.json, mortgageLandingPages.ts or a card fails until the images
are regenerated:

    cd backend && uv run python scripts/generate_og_images.py
"""

import importlib.util
import json
from pathlib import Path
from types import ModuleType

import pytest

SCRIPT = Path(__file__).resolve().parents[2] / "scripts" / "generate_og_images.py"
REGENERATE = "run `cd backend && uv run python scripts/generate_og_images.py`"


@pytest.fixture(scope="module")
def script() -> ModuleType:
    spec = importlib.util.spec_from_file_location("generate_og_images", SCRIPT)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.fixture(scope="module")
def regenerated(script: ModuleType, tmp_path_factory: pytest.TempPathFactory) -> Path:
    out = tmp_path_factory.mktemp("og")
    script.write_outputs(out, out / "ogImages.json")
    return out


def test_manifest_is_in_sync(script: ModuleType, regenerated: Path) -> None:
    fresh = json.loads((regenerated / "ogImages.json").read_text(encoding="utf-8"))
    committed = json.loads(script.MANIFEST.read_text(encoding="utf-8"))
    assert fresh == committed, REGENERATE


def test_images_are_in_sync(script: ModuleType, regenerated: Path) -> None:
    fresh = {p.name: p.read_bytes() for p in regenerated.glob("*.png")}
    committed = {p.name: p.read_bytes() for p in script.OUTPUT_DIR.glob("*.png")}
    assert sorted(fresh) == sorted(committed), REGENERATE
    stale = [name for name, png in fresh.items() if committed[name] != png]
    assert stale == [], f"{stale}: {REGENERATE}"


def test_every_state_and_city_has_an_image(script: ModuleType) -> None:
    cards = script.build_cards()
    for state in script._load("transferTaxStates.json"):
        card = cards[f"grunderwerbsteuer-{state['slug']}"]
        assert f"{state['rate']:.1f}%" in card.headline
    for city in script._load("cityGuides.json"):
        assert f"guide-{city['slug']}" in cards
    mortgage_pages = script.load_mortgage_pages()
    assert mortgage_pages, "no pages parsed from mortgageLandingPages.ts"
    for slug, _ in mortgage_pages:
        assert f"mortgage-{slug}" in cards
