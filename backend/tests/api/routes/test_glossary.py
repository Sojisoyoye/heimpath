"""Tests for Glossary API endpoints."""

import uuid

from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app import crud
from app.core.config import settings
from app.models import UserCreate
from app.models.glossary import GlossaryCategory, GlossaryTerm
from app.schemas.glossary import GlossaryDeepDive
from app.seed_glossary import TERMS, _slugify, seed_glossary
from app.seed_glossary_deep_dives import DEEP_DIVES
from tests.utils.utils import random_email, random_lower_string

BASE = f"{settings.API_V1_STR}/glossary"


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _get_auth_headers(client: TestClient, db: Session) -> dict[str, str]:
    """Create a regular user and return auth headers."""
    email = random_email()
    password = random_lower_string()
    crud.create_user(session=db, user_create=UserCreate(email=email, password=password))
    r = client.post(
        f"{settings.API_V1_STR}/login/access-token",
        data={"username": email, "password": password},
    )
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _create_term(db: Session, **overrides) -> GlossaryTerm:
    """Create a glossary term in the database."""
    defaults = {
        "term_de": "Grundbuch",
        "term_en": "Land Registry",
        "slug": "grundbuch",
        "definition_short": "Official register of property ownership.",
        "definition_long": "The Grundbuch is the official land registry in Germany.",
        "category": GlossaryCategory.LEGAL.value,
        "example_usage": "Check the Grundbuch before buying.",
        "related_terms": [],
    }
    defaults.update(overrides)
    term = GlossaryTerm(**defaults)
    db.add(term)
    db.commit()
    db.refresh(term)
    return term


def _cleanup_terms(db: Session) -> None:
    """Remove all glossary terms."""
    terms = db.exec(select(GlossaryTerm)).all()
    for t in terms:
        db.delete(t)
    db.commit()


# ---------------------------------------------------------------------------
# GET /glossary/
# ---------------------------------------------------------------------------


class TestListTerms:
    """Tests for the glossary list endpoint."""

    def test_returns_200(self, client: TestClient, db: Session) -> None:
        _cleanup_terms(db)
        _create_term(db)
        r = client.get(f"{BASE}/")
        assert r.status_code == 200
        data = r.json()
        assert "data" in data
        assert "total" in data
        assert "page" in data
        assert "page_size" in data
        _cleanup_terms(db)

    def test_returns_empty_list(self, client: TestClient, db: Session) -> None:
        _cleanup_terms(db)
        r = client.get(f"{BASE}/")
        assert r.status_code == 200
        data = r.json()
        assert data["data"] == []
        assert data["total"] == 0

    def test_filters_by_category(self, client: TestClient, db: Session) -> None:
        _cleanup_terms(db)
        _create_term(
            db,
            slug="notar",
            term_de="Notar",
            category=GlossaryCategory.BUYING_PROCESS.value,
        )
        _create_term(
            db,
            slug="grunderwerbsteuer",
            term_de="Grunderwerbsteuer",
            category=GlossaryCategory.COSTS_TAXES.value,
        )
        r = client.get(f"{BASE}/?category=costs_taxes")
        assert r.status_code == 200
        data = r.json()
        assert data["total"] == 1
        assert data["data"][0]["slug"] == "grunderwerbsteuer"
        _cleanup_terms(db)

    def test_pagination(self, client: TestClient, db: Session) -> None:
        _cleanup_terms(db)
        for i in range(5):
            _create_term(db, slug=f"term-{i}", term_de=f"Term {i}")
        r = client.get(f"{BASE}/?page=1&page_size=2")
        assert r.status_code == 200
        data = r.json()
        assert len(data["data"]) == 2
        assert data["total"] == 5
        assert data["page"] == 1
        assert data["page_size"] == 2
        _cleanup_terms(db)


# ---------------------------------------------------------------------------
# GET /glossary/search
# ---------------------------------------------------------------------------


class TestSearchTerms:
    """Tests for the glossary search endpoint."""

    def test_returns_200(self, client: TestClient, db: Session) -> None:
        _cleanup_terms(db)
        _create_term(db)
        r = client.get(f"{BASE}/search?q=grundbuch")
        assert r.status_code == 200
        data = r.json()
        assert "query" in data
        assert "results" in data
        assert "total" in data
        _cleanup_terms(db)

    def test_returns_empty_for_no_match(self, client: TestClient, db: Session) -> None:
        _cleanup_terms(db)
        r = client.get(f"{BASE}/search?q=nonexistent")
        assert r.status_code == 200
        data = r.json()
        assert data["total"] == 0
        assert data["results"] == []

    def test_rejects_short_query(self, client: TestClient) -> None:
        r = client.get(f"{BASE}/search?q=a")
        assert r.status_code == 422

    def test_rejects_missing_query(self, client: TestClient) -> None:
        r = client.get(f"{BASE}/search")
        assert r.status_code == 422


# ---------------------------------------------------------------------------
# GET /glossary/categories
# ---------------------------------------------------------------------------


class TestListCategories:
    """Tests for the glossary categories endpoint."""

    def test_returns_200(self, client: TestClient, db: Session) -> None:
        _cleanup_terms(db)
        _create_term(db)
        r = client.get(f"{BASE}/categories")
        assert r.status_code == 200
        data = r.json()
        assert "categories" in data
        assert len(data["categories"]) >= 1
        _cleanup_terms(db)

    def test_returns_empty_categories(self, client: TestClient, db: Session) -> None:
        _cleanup_terms(db)
        r = client.get(f"{BASE}/categories")
        assert r.status_code == 200
        data = r.json()
        assert data["categories"] == []

    def test_category_has_expected_fields(
        self, client: TestClient, db: Session
    ) -> None:
        _cleanup_terms(db)
        _create_term(db)
        r = client.get(f"{BASE}/categories")
        data = r.json()
        cat = data["categories"][0]
        assert "id" in cat
        assert "name" in cat
        assert "count" in cat
        assert cat["count"] == 1
        _cleanup_terms(db)


# ---------------------------------------------------------------------------
# GET /glossary/{slug}
# ---------------------------------------------------------------------------


class TestGetTerm:
    """Tests for the glossary term detail endpoint."""

    def test_returns_200(self, client: TestClient, db: Session) -> None:
        _cleanup_terms(db)
        _create_term(db)
        r = client.get(f"{BASE}/grundbuch")
        assert r.status_code == 200
        data = r.json()
        assert data["slug"] == "grundbuch"
        assert data["term_de"] == "Grundbuch"
        assert data["term_en"] == "Land Registry"
        assert "definition_long" in data
        assert "related_terms" in data
        _cleanup_terms(db)

    def test_returns_404_for_missing_slug(
        self, client: TestClient, db: Session
    ) -> None:
        _cleanup_terms(db)
        r = client.get(f"{BASE}/nonexistent-term")
        assert r.status_code == 404

    def test_resolves_related_terms(self, client: TestClient, db: Session) -> None:
        _cleanup_terms(db)
        _create_term(db, slug="notar", term_de="Notar", related_terms=[])
        _create_term(
            db,
            slug="grundbuch-detail",
            term_de="Grundbuch Detail",
            related_terms=["notar"],
        )
        r = client.get(f"{BASE}/grundbuch-detail")
        assert r.status_code == 200
        data = r.json()
        assert len(data["related_terms"]) == 1
        assert data["related_terms"][0]["slug"] == "notar"
        _cleanup_terms(db)


# ---------------------------------------------------------------------------
# Deep dives (#319)
# ---------------------------------------------------------------------------

_DEEP_DIVE = {
    "example": "A worked example.",
    "risks": ["Risk one", "Risk two"],
    "questions": ["Question one?"],
}


class TestDeepDive:
    """Deep-dive content on the detail endpoint and in the seed."""

    def test_detail_includes_deep_dive_when_present(
        self, client: TestClient, db: Session
    ) -> None:
        _cleanup_terms(db)
        _create_term(db, deep_dive=_DEEP_DIVE)
        r = client.get(f"{BASE}/grundbuch")
        assert r.status_code == 200
        assert r.json()["deep_dive"] == _DEEP_DIVE
        _cleanup_terms(db)

    def test_detail_deep_dive_is_null_when_absent(
        self, client: TestClient, db: Session
    ) -> None:
        _cleanup_terms(db)
        _create_term(db)
        r = client.get(f"{BASE}/grundbuch")
        assert r.status_code == 200
        assert r.json()["deep_dive"] is None
        _cleanup_terms(db)

    def test_every_deep_dive_matches_a_seeded_term_and_schema(self) -> None:
        seeded_slugs = {_slugify(t["term_de"]) for t in TERMS}
        assert set(DEEP_DIVES) <= seeded_slugs
        assert set(DEEP_DIVES) == {
            "erbbaurecht",
            "sonderumlage",
            "eigenbedarf",
            "vorfaelligkeitsentschaedigung",
            "hausgeld",
            "teilungserklaerung",
        }
        for content in DEEP_DIVES.values():
            parsed = GlossaryDeepDive.model_validate(content)
            assert parsed.example
            assert parsed.risks
            assert parsed.questions

    def test_slugify_transliterates_accents(self) -> None:
        assert _slugify("Exposé") == "expose"
        assert _slugify("Vorfälligkeitsentschädigung") == (
            "vorfaelligkeitsentschaedigung"
        )
        assert _slugify("Grundstück") == "grundstueck"
        assert _slugify("Straße") == "strasse"

    def test_every_related_term_links_to_a_seeded_term(self) -> None:
        seeded_slugs = {_slugify(t["term_de"]) for t in TERMS}
        related = {r for t in TERMS for r in t.get("related_terms", [])}
        assert related <= seeded_slugs

    def test_seed_backfills_existing_terms_without_overwriting(
        self, db: Session
    ) -> None:
        _cleanup_terms(db)
        _create_term(db, term_de="Hausgeld", slug="hausgeld", deep_dive=None)
        _create_term(
            db, term_de="Eigenbedarf", slug="eigenbedarf", deep_dive=_DEEP_DIVE
        )

        seed_glossary(db)

        hausgeld = db.exec(
            select(GlossaryTerm).where(GlossaryTerm.slug == "hausgeld")
        ).one()
        eigenbedarf = db.exec(
            select(GlossaryTerm).where(GlossaryTerm.slug == "eigenbedarf")
        ).one()
        erbbaurecht = db.exec(
            select(GlossaryTerm).where(GlossaryTerm.slug == "erbbaurecht")
        ).one()
        assert hausgeld.deep_dive == DEEP_DIVES["hausgeld"]
        assert eigenbedarf.deep_dive == _DEEP_DIVE
        assert erbbaurecht.deep_dive == DEEP_DIVES["erbbaurecht"]
        _cleanup_terms(db)


# ---------------------------------------------------------------------------
# Admin endpoints (superuser only)
# ---------------------------------------------------------------------------

_SAMPLE_TERM_PAYLOAD = {
    "term_de": "Testbegriff Admin",
    "term_en": "Test Term Admin",
    "slug": "testbegriff-admin",
    "definition_short": "A test term for admin endpoint testing.",
    "definition_long": "Used exclusively by automated admin endpoint tests.",
    "category": "buying_process",
}


class TestAdminEndpoints:
    """Tests for admin-only glossary CRUD endpoints."""

    def test_create_term_requires_superuser(
        self, client: TestClient, db: Session
    ) -> None:
        """Non-superuser cannot create a glossary term."""
        headers = _get_auth_headers(client, db)
        r = client.post(f"{BASE}/", json=_SAMPLE_TERM_PAYLOAD, headers=headers)
        assert r.status_code == 403

    def test_create_term_as_superuser(
        self, client: TestClient, superuser_token_headers: dict[str, str]
    ) -> None:
        """Superuser can create a glossary term."""
        payload = {
            **_SAMPLE_TERM_PAYLOAD,
            "slug": f"su-term-{uuid.uuid4().hex[:8]}",
        }
        r = client.post(f"{BASE}/", json=payload, headers=superuser_token_headers)
        assert r.status_code == 201
        assert r.json()["slug"] == payload["slug"]

    def test_update_term_as_superuser(
        self, client: TestClient, db: Session, superuser_token_headers: dict[str, str]
    ) -> None:
        """Superuser can update a glossary term."""
        slug = f"upd-{uuid.uuid4().hex[:8]}"
        term = _create_term(db, slug=slug, term_de="Orig", term_en="Original")
        r = client.put(
            f"{BASE}/{term.slug}",
            json={"term_en": "Updated Term"},
            headers=superuser_token_headers,
        )
        assert r.status_code == 200
        assert r.json()["term_en"] == "Updated Term"

    def test_update_term_not_found(
        self, client: TestClient, superuser_token_headers: dict[str, str]
    ) -> None:
        """Update non-existent term returns 404."""
        r = client.put(
            f"{BASE}/nonexistent-slug-xyz",
            json={"term_en": "New"},
            headers=superuser_token_headers,
        )
        assert r.status_code == 404

    def test_delete_term_as_superuser(
        self, client: TestClient, db: Session, superuser_token_headers: dict[str, str]
    ) -> None:
        """Superuser can delete a glossary term."""
        slug = f"del-{uuid.uuid4().hex[:8]}"
        _create_term(db, slug=slug, term_de="ToDelete")
        r = client.delete(f"{BASE}/{slug}", headers=superuser_token_headers)
        assert r.status_code == 204

    def test_delete_term_requires_superuser(
        self, client: TestClient, db: Session
    ) -> None:
        """Non-superuser cannot delete a glossary term."""
        headers = _get_auth_headers(client, db)
        slug = f"prot-{uuid.uuid4().hex[:8]}"
        _create_term(db, slug=slug, term_de="Protected")
        r = client.delete(f"{BASE}/{slug}", headers=headers)
        assert r.status_code == 403
