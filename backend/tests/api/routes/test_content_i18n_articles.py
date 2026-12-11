"""German articles from the committed catalogue (task #323, app/content_i18n).

The articles are seeded by migrations (k2g3h4i5j6k7, corrected by
m3n5p7q9r1s3, r5t7v9x1z3b5, x4z6b8d0f2h4, z6b8d0f2h4j6 and b9d1f3h5j7l9), so the
catalogue is checked against that seed text and the API against the seeded rows.
"""

import importlib.util
import re
from pathlib import Path
from types import ModuleType
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, select

import app.content_i18n as content_i18n
from app.core.config import settings
from app.models.article import Article

API = settings.API_V1_STR
DE = {"Accept-Language": "de-DE,de;q=0.9"}
EN = {"Accept-Language": "en"}
GERMAN = content_i18n.catalogue("de", "articles")
VERSIONS = Path(__file__).parents[3] / "app" / "alembic" / "versions"
SLUG = "hidden-costs-buying-property-germany"


def _migration(name: str) -> ModuleType:
    spec = importlib.util.spec_from_file_location(name, VERSIONS / f"{name}.py")
    assert spec is not None
    assert spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _seeded_articles() -> dict[str, dict[str, Any]]:
    """The seeded English articles, with the corrections of later migrations."""
    seed = _migration("k2g3h4i5j6k7_seed_initial_articles")
    fix = _migration("m3n5p7q9r1s3_fix_sales_commission_wording")
    articles = {a["slug"]: dict(a) for a in seed.ARTICLES}
    for table, column, slug, old, new in fix.REPLACEMENTS:
        if table == "article":
            articles[slug][column] = articles[slug][column].replace(old, new)
    facts = _migration("r5t7v9x1z3b5_fix_learn_facts")
    for slug, column, old, new in facts.ARTICLE_REPLACEMENTS:
        assert old in articles[slug][column], (slug, old)
        articles[slug][column] = articles[slug][column].replace(old, new)
    for slug, old, new in facts.TAKEAWAY_REPLACEMENTS:
        takeaways = articles[slug]["key_takeaways"]
        articles[slug]["key_takeaways"] = [new if t == old else t for t in takeaways]
    remaining = _migration("x4z6b8d0f2h4_fix_remaining_facts")
    for slug, column, old, new in remaining.ARTICLE_REPLACEMENTS:
        assert old in articles[slug][column], (slug, old)
        articles[slug][column] = articles[slug][column].replace(old, new)
    summary = _migration("z6b8d0f2h4j6_energy_article_summary_gmodg")
    for column, old, new in summary.ARTICLE_UPDATES:
        assert articles[summary.SLUG][column] == old, column
        articles[summary.SLUG][column] = new
    apartment = _migration("b9d1f3h5j7l9_content_flat_to_apartment")
    for slug, column, old, new in apartment.ARTICLE_REPLACEMENTS:
        assert old in articles[slug][column], (slug, old)
        articles[slug][column] = articles[slug][column].replace(old, new)
    return articles


SEED = _seeded_articles()


def _structure(markdown: str) -> list[str]:
    """Heading levels, list and table rows and code fences, in order."""
    marks = []
    for line in markdown.splitlines():
        match = re.match(r"(#+ |- \[ \] |- |\d+\. |\||```)", line)
        if match:
            marks.append(re.sub(r"\d+", "1", match.group(1)))
    return marks


class TestArticleCatalogue:
    def test_has_an_up_to_date_entry_for_every_seeded_article(self) -> None:
        assert set(GERMAN) == set(SEED)
        for slug, article in SEED.items():
            assert GERMAN[slug]["source_hash"] == content_i18n.source_hash(
                "articles", article
            ), f"{slug}: German entry is stale, update it and re-stamp"

    def test_entries_keep_the_shape_of_the_english_text(self) -> None:
        for slug, article in SEED.items():
            entry = GERMAN[slug]
            assert len(entry["meta_description"]) <= 320
            assert len(entry["key_takeaways"]) == len(article["key_takeaways"])
            assert _structure(entry["content"]) == _structure(article["content"]), slug
            assert "EUR" not in entry["content"], slug

    def test_corrected_commission_sentence_is_translated(self) -> None:
        assert "§ 656c BGB" in GERMAN[SLUG]["content"]
        assert "Bestellerprinzip" in GERMAN[SLUG]["content"]


class TestGermanArticlesApi:
    @pytest.fixture(autouse=True)
    def _seeded(self, db: Session) -> None:
        rows = db.exec(select(Article).where(Article.slug.in_(list(SEED)))).all()  # type: ignore[attr-defined]
        stale = [
            r.slug
            for r in rows
            if content_i18n.source_hash("articles", r) != GERMAN[r.slug]["source_hash"]
        ]
        if len(rows) != len(SEED) or stale:
            pytest.skip("seeded articles missing or edited in this database")

    def test_detail_in_german(self, client: TestClient) -> None:
        detail = client.get(f"{API}/articles/{SLUG}", headers=DE).json()
        german = GERMAN[SLUG]
        for field in ("title", "meta_description", "excerpt", "content"):
            assert detail[field] == german[field]
        assert detail["key_takeaways"] == german["key_takeaways"]
        assert detail["category"] == "costs_and_taxes"

    def test_related_articles_in_german(self, client: TestClient) -> None:
        detail = client.get(f"{API}/articles/{SLUG}", headers=DE).json()
        related = detail["related_articles"]
        assert related
        for summary in related:
            assert summary["title"] == GERMAN[summary["slug"]]["title"]
            assert summary["excerpt"] == GERMAN[summary["slug"]]["excerpt"]

    def test_list_in_german(self, client: TestClient) -> None:
        listed = client.get(
            f"{API}/articles/", params={"page_size": 100}, headers=DE
        ).json()
        titles = {a["slug"]: a["title"] for a in listed["data"]}
        for slug in SEED:
            assert titles[slug] == GERMAN[slug]["title"]

    def test_english_is_unchanged(self, client: TestClient) -> None:
        detail = client.get(f"{API}/articles/{SLUG}", headers=EN).json()
        assert detail["title"] == SEED[SLUG]["title"]
        assert detail["content"] == SEED[SLUG]["content"]

    def test_search_finds_words_only_in_the_german_text(
        self, client: TestClient
    ) -> None:
        found = client.get(
            f"{API}/articles/search", params={"q": "Schlüsselübergabe"}, headers=DE
        ).json()
        slugs = [a["slug"] for a in found["data"]]
        assert "complete-guide-buying-property-germany" in slugs
        for item in found["data"]:
            assert item["title"] == GERMAN[item["slug"]]["title"]

        english = client.get(
            f"{API}/articles/search", params={"q": "Schlüsselübergabe"}, headers=EN
        ).json()
        assert english["data"] == []

    def test_global_search_returns_german_titles(
        self, client: TestClient, normal_user_token_headers: dict[str, str]
    ) -> None:
        found = client.get(
            f"{API}/search/",
            params={"q": "Grunderwerbsteuer"},
            headers={**normal_user_token_headers, **DE},
        ).json()
        assert found["articles"]
        for result in found["articles"]:
            slug = result["url_path"].removeprefix("/articles/")
            assert result["title"] == GERMAN[slug]["title"]
