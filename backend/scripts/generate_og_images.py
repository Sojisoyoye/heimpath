"""Generate the static Open Graph images of the public pages.

Writes one 1200x630 PNG per public page type (and per transfer-tax state and
city guide) to ``frontend/public/images/og/`` and a manifest the frontend
reads (``frontend/src/common/constants/ogImages.json``: key -> path and alt
text). The outputs are committed; rerun after changing a card or the state
and city data:

    cd backend && uv run python scripts/generate_og_images.py

Uses the same card layout as the dynamic share images (``app.core.og_card``)
and needs no database or ``.env``.
"""

import json
import re
import sys
from pathlib import Path
from typing import Any

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.core.og_card import OgCard, render_card  # noqa: E402

FRONTEND_DIR = BACKEND_DIR.parent / "frontend"
CONSTANTS_DIR = FRONTEND_DIR / "src" / "common" / "constants"
OUTPUT_DIR = FRONTEND_DIR / "public" / "images" / "og"
MANIFEST = CONSTANTS_DIR / "ogImages.json"
MORTGAGE_PAGES = CONSTANTS_DIR / "mortgageLandingPages.ts"
# slug and title of each page object in mortgageLandingPages.ts
MORTGAGE_PAGE_PATTERN = re.compile(r'slug: "([^"]+)",\s*title:\s*"([^"]+)"')
PUBLIC_PATH = "/images/og"
MAX_BYTES = 100_000
EXAMPLE_PRICE = 400_000  # same example price as the state transfer-tax pages


def _euro(amount: float) -> str:
    """en-GB euros, as on the tools and guide pages: 400000 -> '€400,000'."""
    return f"€{round(amount):,}"


def _rate(rate: float) -> str:
    return f"{rate:.1f}%"


def _load(name: str) -> list[dict[str, Any]]:
    data: list[dict[str, Any]] = json.loads(
        (CONSTANTS_DIR / name).read_text(encoding="utf-8")
    )
    return data


def _page_cards() -> dict[str, OgCard]:
    """Cards of the fixed public pages."""
    return {
        "default": OgCard(
            kicker="Buying property in Germany",
            headline="Know if an apartment in Germany is worth buying",
            subline="Buying costs, cashflow and yield, explained in English",
        ),
        "tools": OgCard(
            kicker="Free calculators",
            headline="Free property calculators for Germany",
            subline="Buying costs, mortgage, rent vs. buy and rental yield",
        ),
        "tool-property-cost-calculator": OgCard(
            kicker="Free calculator",
            headline="What does buying an apartment in Germany cost?",
            subline="Transfer tax, notary, land registry and agent fees",
        ),
        "tool-mortgage-calculator": OgCard(
            kicker="Free calculator",
            headline="Mortgage calculator for Germany",
            subline="Monthly payment, interest and repayment plan",
        ),
        "tool-rent-vs-buy-calculator": OgCard(
            kicker="Free calculator",
            headline="Rent or buy in Germany?",
            subline="Compare the cost of renting and buying over the years",
        ),
        "tool-roi-calculator": OgCard(
            kicker="Free calculator",
            headline="Rental yield and ROI calculator",
            subline="Yield, cashflow and return on equity of a rental apartment",
        ),
        "laws": OgCard(
            kicker="Laws explained",
            headline="German property law in plain English",
            subline="What each law means when you buy a home in Germany",
        ),
        "glossary": OgCard(
            kicker="Glossary",
            headline="German property terms, explained in English",
            subline="From Auflassung to Zwangsversteigerung",
        ),
        "articles": OgCard(
            kicker="Articles",
            headline="Buying property in Germany as a foreigner",
            subline="Step-by-step articles on costs, financing and the purchase",
        ),
        "guides": OgCard(
            kicker="City buying guides",
            headline="Where to buy an apartment in Germany",
            subline="Prices, transfer tax and rent rules city by city",
        ),
        "mortgage-guide": OgCard(
            kicker="Guide",
            headline="Getting a mortgage in Germany as a foreigner",
        ),
        "bank-account-guide": OgCard(
            kicker="Guide",
            headline="Opening a German bank account as a foreigner",
        ),
    }


def load_mortgage_pages() -> list[tuple[str, str]]:
    """(slug, title) of each mortgage landing page, read from the TS data."""
    source = MORTGAGE_PAGES.read_text(encoding="utf-8")
    return MORTGAGE_PAGE_PATTERN.findall(source)


def _mortgage_cards(pages: list[tuple[str, str]]) -> dict[str, OgCard]:
    """Index card plus one card per mortgage landing page (its own title)."""
    cards = {
        "mortgages": OgCard(
            kicker="Mortgage guides",
            headline="German mortgages for expats",
            subline="Blue Card financing, 110% loans, deposits and what banks check",
        )
    }
    for slug, title in pages:
        cards[f"mortgage-{slug}"] = OgCard(kicker="Mortgage guide", headline=title)
    return cards


def _transfer_tax_cards(states: list[dict[str, Any]]) -> dict[str, OgCard]:
    """Overview card plus one card per state, with an example tax amount."""
    rates = [float(s["rate"]) for s in states]
    cards = {
        "grunderwerbsteuer": OgCard(
            kicker="Property transfer tax",
            headline="Grunderwerbsteuer in every German state",
            figures=(
                ("Lowest rate", _rate(min(rates))),
                ("Highest rate", _rate(max(rates))),
                ("States", str(len(states))),
            ),
        )
    }
    for state in states:
        rate = float(state["rate"])
        cards[f"grunderwerbsteuer-{state['slug']}"] = OgCard(
            kicker="Grunderwerbsteuer",
            headline=f"Transfer tax in {state['nameEn']}: {_rate(rate)}",
            figures=(
                ("Rate", _rate(rate)),
                (f"Tax on {_euro(EXAMPLE_PRICE)}", _euro(EXAMPLE_PRICE * rate / 100)),
            ),
        )
    return cards


def _city_cards(
    cities: list[dict[str, Any]], states: list[dict[str, Any]]
) -> dict[str, OgCard]:
    """One card per city guide: asking price range and transfer tax."""
    rate_by_code = {s["code"]: float(s["rate"]) for s in states}
    cards = {}
    for city in cities:
        price = city["pricePerSqm"]
        figures = [
            ("Asking price per m²", f"{_euro(price['min'])}–{_euro(price['max'])}")
        ]
        if city["stateCode"] in rate_by_code:
            figures.append(("Transfer tax", _rate(rate_by_code[city["stateCode"]])))
        cards[f"guide-{city['slug']}"] = OgCard(
            kicker="City buying guide",
            headline=f"Buying an apartment in {city['name']} as a foreigner",
            figures=tuple(figures),
        )
    return cards


def build_cards() -> dict[str, OgCard]:
    """Every static card, keyed by image name, from the frontend's data."""
    states = _load("transferTaxStates.json")
    cities = _load("cityGuides.json")
    return {
        **_page_cards(),
        **_transfer_tax_cards(states),
        **_city_cards(cities, states),
        **_mortgage_cards(load_mortgage_pages()),
    }


def write_outputs(output_dir: Path, manifest_path: Path) -> int:
    """Render every card into ``output_dir`` and write the manifest.

    Removes PNGs in ``output_dir`` that no card produces any more. Returns
    the number of images written.
    """
    cards = build_cards()
    output_dir.mkdir(parents=True, exist_ok=True)
    for stale in output_dir.glob("*.png"):
        if stale.stem not in cards:
            stale.unlink()

    manifest: dict[str, dict[str, str]] = {}
    for key, card in cards.items():
        png = render_card(card)
        if len(png) > MAX_BYTES:
            raise SystemExit(f"{key}.png is {len(png)} bytes (max {MAX_BYTES})")
        (output_dir / f"{key}.png").write_bytes(png)
        manifest[key] = {
            "path": f"{PUBLIC_PATH}/{key}.png",
            "alt": f"HeimPath. {card.kicker}: {card.headline}",
        }

    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    return len(cards)


def main() -> None:
    count = write_outputs(OUTPUT_DIR, MANIFEST)
    sys.stdout.write(f"Wrote {count} images to {OUTPUT_DIR} and {MANIFEST}\n")


if __name__ == "__main__":
    main()
