"""German laws from the committed catalogue (task #323, app/content_i18n).

The catalogue must cover every seeded law, its court rulings and its state
variations, and stay in step with the English seed text.
"""

from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, col, select

import app.content_i18n as content_i18n
from app.core.config import settings
from app.models.legal import Law
from app.seed_laws import COURT_RULINGS, LAWS, STATE_VARIATIONS, seed_laws

API = settings.API_V1_STR
DE = {"Accept-Language": "de-DE,de;q=0.9"}
EN = {"Accept-Language": "en"}
GERMAN = content_i18n.catalogue("de", "laws")
LAW_FIELDS = content_i18n.SPECS["laws"].fields
TRANSFER_TAX = "§ 1 GrEStG"
VARIATION_TITLE = "Real Estate Transfer Tax Rate (Grunderwerbsteuersatz)"


def _variation(item: dict[str, str]) -> dict[str, str]:
    """A state variation as seed_laws stores it."""
    return {
        "state_code": item["state_code"],
        "state_name": item["state_name"],
        "variation_title": VARIATION_TITLE,
        "variation_value": item["rate"],
        "variation_description": item["description"],
    }


def _seed_row(law: dict[str, Any]) -> dict[str, Any]:
    """A seeded law with its children, shaped like the database row."""
    citation = law["citation"]
    return {
        **law,
        "court_rulings": [r for r in COURT_RULINGS if r["law_citation"] == citation],
        "state_variations": (
            [_variation(v) for v in STATE_VARIATIONS]
            if citation == TRANSFER_TAX
            else []
        ),
    }


SEED = {law["citation"]: _seed_row(law) for law in LAWS}


@pytest.fixture
def seeded_laws(db: Session) -> None:
    """The seeded laws exactly as in the seed (other tests may edit rows)."""
    for law in db.exec(select(Law).where(col(Law.citation).in_(SEED))).all():
        db.delete(law)
    db.commit()
    seed_laws(db)


def _law_id(client: TestClient, citation: str) -> str:
    r = client.get(f"{API}/laws/", params={"page_size": 100}, headers=EN)
    ids = {item["citation"]: str(item["id"]) for item in r.json()["data"]}
    return ids[citation]


# ---------------------------------------------------------------------------
# Catalogue
# ---------------------------------------------------------------------------


class TestLawsCatalogue:
    def test_has_an_up_to_date_entry_for_every_seeded_law(self) -> None:
        assert set(GERMAN) == set(SEED)
        for citation, row in SEED.items():
            assert GERMAN[citation]["source_hash"] == content_i18n.source_hash(
                "laws", row
            ), f"{citation}: German entry is stale, update it and re-stamp"

    def test_translates_exactly_the_fields_the_english_has(self) -> None:
        for citation, row in SEED.items():
            entry = GERMAN[citation]
            for field in LAW_FIELDS:
                assert (field in entry) == (row.get(field) is not None), (
                    f"{citation}: {field}"
                )
            english_paragraphs = row["detailed_explanation"].count("\n\n")
            assert entry["detailed_explanation"].count("\n\n") == english_paragraphs

    def test_translates_every_ruling_and_state_variation(self) -> None:
        rulings = {
            c: {r["case_number"] for r in row["court_rulings"]}
            for c, row in SEED.items()
        }
        variations = {
            c: {v["state_code"] for v in row["state_variations"]}
            for c, row in SEED.items()
        }
        for citation, entry in GERMAN.items():
            assert set(entry.get("court_rulings", {})) == rulings[citation]
            assert set(entry.get("state_variations", {})) == variations[citation]
            for ruling in entry.get("court_rulings", {}).values():
                assert set(ruling) == {"title", "summary", "significance"}
            for variation in entry.get("state_variations", {}).values():
                assert len(variation) == 4


# ---------------------------------------------------------------------------
# API
# ---------------------------------------------------------------------------


@pytest.mark.usefixtures("seeded_laws")
class TestGermanLawsApi:
    def test_detail_with_court_ruling_in_german(self, client: TestClient) -> None:
        citation = "§ 573 BGB"
        detail = client.get(
            f"{API}/laws/{_law_id(client, citation)}", headers=DE
        ).json()
        german = GERMAN[citation]
        assert detail["title_en"] == "Kündigung durch den Vermieter"
        assert detail["detailed_explanation"] == german["detailed_explanation"]
        assert detail["tenant_implications"] == german["tenant_implications"]
        assert detail["title_de"] == "Ordentliche Kündigung des Vermieters"
        assert detail["citation"] == citation
        assert detail["court_rulings"] == []

    def test_court_ruling_in_german(self, client: TestClient) -> None:
        detail = client.get(
            f"{API}/laws/{_law_id(client, '§ 558 BGB')}", headers=DE
        ).json()
        ruling = detail["court_rulings"][0]
        assert ruling["case_number"] == "VIII ZR 217/14"
        assert ruling["title"] == "Berliner Absenkung der Kappungsgrenze ist rechtmäßig"
        assert ruling["court_name"] == "Bundesgerichtshof (BGH)"

    def test_detail_with_state_variations_in_german(self, client: TestClient) -> None:
        detail = client.get(
            f"{API}/laws/{_law_id(client, TRANSFER_TAX)}", headers=DE
        ).json()
        assert detail["title_en"] == "Grunderwerbsteuer"
        variations = {v["state_code"]: v for v in detail["state_variations"]}
        assert len(variations) == 16
        bavaria = variations["BY"]
        assert bavaria["variation_title"] == "Grunderwerbsteuersatz"
        assert bavaria["variation_value"] == "3,5 %"
        assert bavaria["variation_description"].startswith("Bayern hat mit 3,5 %")

    def test_detail_in_english_is_unchanged(self, client: TestClient) -> None:
        detail = client.get(
            f"{API}/laws/{_law_id(client, TRANSFER_TAX)}", headers=EN
        ).json()
        assert detail["title_en"] == SEED[TRANSFER_TAX]["title_en"]
        variations = {v["state_code"]: v for v in detail["state_variations"]}
        assert variations["BY"]["variation_value"] == "3.5%"
        assert variations["BY"]["variation_title"] == VARIATION_TITLE

    def test_list_in_german(self, client: TestClient) -> None:
        r = client.get(f"{API}/laws/", params={"page_size": 100}, headers=DE)
        listed = {item["citation"]: item for item in r.json()["data"]}
        for citation in SEED:
            assert listed[citation]["title_en"] == GERMAN[citation]["title_en"]
            assert (
                listed[citation]["one_line_summary"]
                == GERMAN[citation]["one_line_summary"]
            )

    def test_search_finds_and_returns_german_text(self, client: TestClient) -> None:
        params = {"q": "Gefahrtragung"}
        english = client.get(f"{API}/laws/search", params=params, headers=EN)
        assert english.json()["data"] == []
        german = client.get(f"{API}/laws/search", params=params, headers=DE).json()
        found = {item["citation"]: item for item in german["data"]}
        assert set(found) == {"§ 433 BGB"}
        assert found["§ 433 BGB"]["title_en"] == GERMAN["§ 433 BGB"]["title_en"]
