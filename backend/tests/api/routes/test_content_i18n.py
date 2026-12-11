"""Learn content in the reader's language (task #323, app/content_i18n).

German glossary from the committed catalogue; laws and articles through a
catalogue patched in for the test, since their German files come later.
"""

import uuid
from collections.abc import Generator
from datetime import datetime, timezone
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, select

import app.content_i18n as content_i18n
from app.core.config import settings
from app.models.article import (
    Article,
    ArticleCategory,
    ArticleStatus,
    DifficultyLevel,
)
from app.models.glossary import GlossaryCategory, GlossaryTerm
from app.models.legal import (
    CourtRuling,
    Law,
    LawCategory,
    PropertyTypeApplicability,
)
from app.seed_glossary import TERMS, _slugify, seed_glossary
from app.seed_glossary_deep_dives import DEEP_DIVES

API = settings.API_V1_STR
DE = {"Accept-Language": "de-DE,de;q=0.9"}
EN = {"Accept-Language": "en"}
GERMAN = content_i18n.catalogue("de", "glossary")
SEED = {_slugify(t["term_de"]): t for t in TERMS}


@pytest.fixture
def seeded_glossary(db: Session) -> Generator[None, None, None]:
    """The 55 seeded glossary terms, exactly as in the seed (other glossary
    tests delete and edit terms)."""
    for term in db.exec(select(GlossaryTerm)).all():
        db.delete(term)
    db.commit()
    seed_glossary(db)
    yield


def _german(slug: str, field: str) -> Any:
    return GERMAN[slug][field]


# ---------------------------------------------------------------------------
# Catalogue
# ---------------------------------------------------------------------------


class TestGlossaryCatalogue:
    def test_has_an_up_to_date_entry_for_every_seeded_term(self) -> None:
        assert set(GERMAN) == set(SEED)
        for slug, term in SEED.items():
            row = {**term, "slug": slug, "deep_dive": DEEP_DIVES.get(slug)}
            assert GERMAN[slug]["source_hash"] == content_i18n.source_hash(
                "glossary", row
            ), f"{slug}: German entry is stale, update it and re-stamp"

    def test_entries_keep_the_shape_of_the_english_text(self) -> None:
        for slug, term in SEED.items():
            entry = GERMAN[slug]
            english_paragraphs = term["definition_long"].count("\n\n")
            assert entry["definition_long"].count("\n\n") == english_paragraphs
            assert len(entry["definition_short"]) <= 300
            assert "term_en" not in entry
            if slug in DEEP_DIVES:
                assert len(entry["deep_dive"]["risks"]) == len(
                    DEEP_DIVES[slug]["risks"]
                )
                assert len(entry["deep_dive"]["questions"]) == len(
                    DEEP_DIVES[slug]["questions"]
                )

    def test_hash_changes_with_any_translatable_field(self) -> None:
        row = {**SEED["grundbuch"], "slug": "grundbuch", "deep_dive": None}
        before = content_i18n.source_hash("glossary", row)
        assert len(before) == 16
        assert content_i18n.source_hash("glossary", {**row}) == before
        assert (
            content_i18n.source_hash("glossary", {**row, "example_usage": "x"})
            != before
        )
        # Fields that are not translated do not count.
        assert content_i18n.source_hash("glossary", {**row, "term_de": "x"}) == before

    def test_english_and_unknown_languages_get_no_translation(self) -> None:
        row = {**SEED["grundbuch"], "slug": "grundbuch", "deep_dive": None}
        assert content_i18n.translation("glossary", row, "de") is not None
        assert content_i18n.translation("glossary", row, "en") is None
        assert content_i18n.translation("glossary", row, "fr") is None


# ---------------------------------------------------------------------------
# Glossary API
# ---------------------------------------------------------------------------


@pytest.mark.usefixtures("seeded_glossary")
class TestGermanGlossary:
    def test_list_in_german(self, client: TestClient) -> None:
        r = client.get(f"{API}/glossary/", params={"page_size": 100}, headers=DE)
        assert r.status_code == 200
        terms = {t["slug"]: t for t in r.json()["data"]}
        assert len(terms) == len(SEED)
        for slug, term in terms.items():
            assert term["definition_short"] == _german(slug, "definition_short")
            # Not translated: the German term and the English equivalent.
            assert term["term_de"] == SEED[slug]["term_de"]
            assert term["term_en"] == SEED[slug]["term_en"]

    def test_list_in_english_is_unchanged(self, client: TestClient) -> None:
        for headers in (EN, {}):
            r = client.get(
                f"{API}/glossary/", params={"page_size": 100}, headers=headers
            )
            for term in r.json()["data"]:
                english = SEED[term["slug"]]["definition_short"]
                assert term["definition_short"] == english

    def test_detail_in_german(self, client: TestClient) -> None:
        r = client.get(f"{API}/glossary/hausgeld", headers=DE)
        assert r.status_code == 200
        term = r.json()
        assert term["definition_long"] == _german("hausgeld", "definition_long")
        assert term["example_usage"] == _german("hausgeld", "example_usage")
        assert term["deep_dive"] == _german("hausgeld", "deep_dive")
        assert term["term_en"] == "Condominium Management Fee"
        related = {t["slug"]: t for t in term["related_terms"]}
        assert related["eigentumswohnung"]["definition_short"] == _german(
            "eigentumswohnung", "definition_short"
        )

    def test_detail_in_english_is_unchanged(self, client: TestClient) -> None:
        term = client.get(f"{API}/glossary/hausgeld", headers=EN).json()
        assert term["definition_long"] == SEED["hausgeld"]["definition_long"]
        assert term["deep_dive"] == DEEP_DIVES["hausgeld"]

    def test_search_returns_german_text(self, client: TestClient) -> None:
        r = client.get(f"{API}/glossary/search", params={"q": "Grundbuch"}, headers=DE)
        results = {t["slug"]: t for t in r.json()["results"]}
        assert "grundbuch" in results
        assert results["grundbuch"]["definition_short"] == _german(
            "grundbuch", "definition_short"
        )

    def test_search_finds_words_only_in_the_german_text(
        self, client: TestClient
    ) -> None:
        params = {"q": "Grundpfandrechte"}
        english = client.get(f"{API}/glossary/search", params=params, headers=EN)
        assert english.json()["total"] == 0
        german = client.get(f"{API}/glossary/search", params=params, headers=DE)
        slugs = {t["slug"] for t in german.json()["results"]}
        assert {"grundbuch", "grundbuchauszug"} <= slugs

    def test_edited_english_falls_back_to_english(
        self, client: TestClient, db: Session
    ) -> None:
        term = db.exec(select(GlossaryTerm).where(GlossaryTerm.slug == "notar")).one()
        term.definition_short = "An edited English definition."
        db.add(term)
        db.commit()

        detail = client.get(f"{API}/glossary/notar", headers=DE).json()
        assert detail["definition_short"] == "An edited English definition."
        assert detail["definition_long"] == SEED["notar"]["definition_long"]
        # Other terms stay German.
        other = client.get(f"{API}/glossary/grundbuch", headers=DE).json()
        assert other["definition_short"] == _german("grundbuch", "definition_short")

    def test_term_without_entry_is_english(
        self, client: TestClient, db: Session
    ) -> None:
        db.add(
            GlossaryTerm(
                term_de="Testbegriff",
                term_en="Test term",
                slug="testbegriff",
                definition_short="Only in English.",
                definition_long="Only in English, long.",
                category=GlossaryCategory.LEGAL.value,
            )
        )
        db.commit()
        detail = client.get(f"{API}/glossary/testbegriff", headers=DE).json()
        assert detail["definition_short"] == "Only in English."

    def test_language_falls_back_to_the_users_saved_language(
        self, client: TestClient, normal_user_token_headers: dict[str, str]
    ) -> None:
        r = client.patch(
            f"{API}/users/me",
            json={"preferred_language": "de"},
            headers=normal_user_token_headers,
        )
        assert r.status_code == 200
        try:
            detail = client.get(
                f"{API}/glossary/grundbuch", headers=normal_user_token_headers
            ).json()
            assert detail["definition_short"] == _german(
                "grundbuch", "definition_short"
            )
        finally:
            client.patch(
                f"{API}/users/me",
                json={"preferred_language": "en"},
                headers=normal_user_token_headers,
            )


# ---------------------------------------------------------------------------
# Laws and articles (catalogues patched in)
# ---------------------------------------------------------------------------


def _patch_catalogue(
    monkeypatch: pytest.MonkeyPatch, content_type: str, entries: dict
) -> None:
    real = content_i18n.catalogue

    def fake(language: str, kind: str) -> dict:
        if language == "de" and kind == content_type:
            return entries
        return real(language, kind)  # type: ignore[arg-type]

    monkeypatch.setattr(content_i18n, "catalogue", fake)


@pytest.fixture
def law(db: Session) -> Generator[Law, None, None]:
    law = Law(
        id=uuid.uuid4(),
        citation=f"§ {uuid.uuid4().hex[:6]} TEST",
        title_de="Vertragstypische Pflichten beim Kaufvertrag",
        title_en="Typical obligations in a purchase contract",
        category=LawCategory.BUYING_PROCESS.value,
        property_type=PropertyTypeApplicability.ALL.value,
        one_line_summary="Zebrafinch obligations of buyer and seller.",
        short_summary="Short summary.",
        detailed_explanation="Detailed explanation.",
        buyer_implications="Pay the price.",
    )
    db.add(law)
    db.add(
        CourtRuling(
            law_id=law.id,
            court_name="Bundesgerichtshof (BGH)",
            case_number="V ZR 1/24",
            ruling_date=datetime(2024, 1, 1, tzinfo=timezone.utc),
            title="A ruling",
            summary="What the court said.",
        )
    )
    db.commit()
    db.refresh(law)
    yield law
    db.delete(law)
    db.commit()


def _law_entry(law: Law) -> dict:
    return {
        "source_hash": content_i18n.source_hash("laws", law),
        "title_en": "Pflichten aus dem Kaufvertrag",
        "one_line_summary": "Zebrafink-Pflichten von Käufer und Verkäufer.",
        "short_summary": "Kurzfassung.",
        "court_rulings": {"V ZR 1/24": {"title": "Ein Urteil"}},
    }


class TestGermanLaws:
    def test_detail_list_and_search_in_german(
        self, client: TestClient, monkeypatch: pytest.MonkeyPatch, law: Law
    ) -> None:
        _patch_catalogue(monkeypatch, "laws", {law.citation: _law_entry(law)})

        detail = client.get(f"{API}/laws/{law.id}", headers=DE).json()
        assert detail["title_en"] == "Pflichten aus dem Kaufvertrag"
        assert detail["short_summary"] == "Kurzfassung."
        assert detail["detailed_explanation"] == "Detailed explanation."
        assert detail["title_de"] == law.title_de
        ruling = detail["court_rulings"][0]
        assert ruling["title"] == "Ein Urteil"
        assert ruling["summary"] == "What the court said."
        assert ruling["case_number"] == "V ZR 1/24"

        laws = client.get(f"{API}/laws/", params={"page_size": 100}, headers=DE)
        listed = {item["citation"]: item for item in laws.json()["data"]}
        assert listed[law.citation]["title_en"] == "Pflichten aus dem Kaufvertrag"

        found = client.get(f"{API}/laws/search", params={"q": "Zebrafink"}, headers=DE)
        assert [item["citation"] for item in found.json()["data"]] == [law.citation]

        english = client.get(f"{API}/laws/{law.id}", headers=EN).json()
        assert english["title_en"] == law.title_en
        assert english["court_rulings"][0]["title"] == "A ruling"

    def test_edited_ruling_makes_the_law_english(
        self,
        client: TestClient,
        db: Session,
        monkeypatch: pytest.MonkeyPatch,
        law: Law,
    ) -> None:
        _patch_catalogue(monkeypatch, "laws", {law.citation: _law_entry(law)})
        law.court_rulings[0].summary = "An edited summary."
        db.commit()

        detail = client.get(f"{API}/laws/{law.id}", headers=DE).json()
        assert detail["title_en"] == law.title_en
        assert detail["court_rulings"][0]["title"] == "A ruling"


@pytest.fixture
def article(db: Session) -> Generator[Article, None, None]:
    article = Article(
        id=uuid.uuid4(),
        slug=f"i18n-{uuid.uuid4().hex[:8]}",
        title="Buying a flat",
        meta_description="Meta.",
        category=ArticleCategory.BUYING_PROCESS.value,
        difficulty_level=DifficultyLevel.BEGINNER.value,
        status=ArticleStatus.PUBLISHED.value,
        excerpt="Excerpt.",
        content="Content.",
        key_takeaways=["One", "Two"],
        reading_time_minutes=1,
        view_count=0,
        author_name="HeimPath",
    )
    db.add(article)
    db.commit()
    db.refresh(article)
    yield article
    db.delete(article)
    db.commit()


class TestGermanArticles:
    def test_detail_list_and_search_in_german(
        self, client: TestClient, monkeypatch: pytest.MonkeyPatch, article: Article
    ) -> None:
        entry = {
            "source_hash": content_i18n.source_hash("articles", article),
            "title": "Eine Wohnung kaufen",
            "excerpt": "Kurzbeschreibung Quokka.",
            "content": "Inhalt.",
            "key_takeaways": ["Eins", "Zwei"],
        }
        _patch_catalogue(monkeypatch, "articles", {article.slug: entry})

        detail = client.get(f"{API}/articles/{article.slug}", headers=DE).json()
        assert detail["title"] == "Eine Wohnung kaufen"
        assert detail["content"] == "Inhalt."
        assert detail["key_takeaways"] == ["Eins", "Zwei"]
        assert detail["meta_description"] == "Meta."
        assert detail["author_name"] == "HeimPath"

        listed = client.get(
            f"{API}/articles/", params={"page_size": 100}, headers=DE
        ).json()
        titles = {a["slug"]: a["title"] for a in listed["data"]}
        assert titles[article.slug] == "Eine Wohnung kaufen"

        found = client.get(
            f"{API}/articles/search", params={"q": "quokka"}, headers=DE
        ).json()
        assert [a["slug"] for a in found["data"]] == [article.slug]

        english = client.get(f"{API}/articles/{article.slug}", headers=EN).json()
        assert english["title"] == "Buying a flat"
