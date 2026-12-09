"""Opt-in share links for hidden cost, financing and ownership calculations.

Saving is private. The owner creates a link with POST .../{id}/share and
revokes it with DELETE .../{id}/share. The public GET .../share/{share_id}
returns a minimal view and 404 once the link is revoked.
"""

from dataclasses import dataclass, field
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from app import crud
from app.core.config import settings
from app.models import UserCreate
from tests.utils.utils import random_email, random_lower_string

API = settings.API_V1_STR


@dataclass(frozen=True)
class ShareKind:
    """Endpoints and payload for one kind of saved calculation."""

    name: str
    collection: str  # POST to save, /{id} for the record
    payload: dict[str, Any]
    # Keys the public view must never contain
    private_keys: tuple[str, ...] = ()
    # Keys the public view must contain
    public_keys: tuple[str, ...] = field(default_factory=tuple)

    def share_path(self, record_id: str) -> str:
        return f"{self.collection}/{record_id}/share"

    def public_path(self, share_id: str) -> str:
        return f"{self.collection}/share/{share_id}"


KINDS = [
    ShareKind(
        name="hidden-costs",
        collection=f"{API}/calculators/hidden-costs",
        payload={
            "name": "My flat",
            "property_price": 400_000,
            "state_code": "BE",
            "property_type": "apartment",
            "include_agent": True,
            "renovation_level": "light",
            "include_moving": True,
        },
        public_keys=("property_price", "total_cost_of_ownership", "name"),
    ),
    ShareKind(
        name="financing",
        collection=f"{API}/financing/eligibility",
        payload={
            "name": "My check",
            "employment_status": "permanent",
            "employment_years": 3,
            "monthly_net_income": 4321.0,
            "monthly_debt": 543.0,
            "available_down_payment": 60_000.0,
            "schufa_rating": "good",
            "residency_status": "non_eu",
        },
        private_keys=(
            "monthly_net_income",
            "monthly_debt",
            "schufa_rating",
            "residency_status",
            "employment_status",
            "employment_years",
            "available_down_payment",
            "strengths",
            "improvements",
        ),
        public_keys=("total_score", "likelihood_label", "document_checklist"),
    ),
    ShareKind(
        name="ownership",
        collection=f"{API}/calculators/ownership-comparison",
        payload={
            "name": "My portfolio",
            "num_properties": 3,
            "annual_rental_income": 60_000.0,
            "personal_marginal_tax_rate": 42.0,
            "annual_appreciation": 3.0,
            "holding_period": 15,
            "total_property_value": 1_000_000.0,
        },
        private_keys=(
            "num_properties",
            "total_property_value",
            "annual_rental_income",
            "personal_marginal_tax_rate",
            "results",
        ),
        public_keys=("recommendation", "private", "gmbh", "breakeven_year"),
    ),
]

KIND_IDS = [k.name for k in KINDS]
ALWAYS_PRIVATE = ("id", "share_id", "user_id")


def _auth_headers(client: TestClient, db: Session) -> dict[str, str]:
    """Create a fresh user and return bearer headers."""
    email, password = random_email(), random_lower_string()
    crud.create_user(session=db, user_create=UserCreate(email=email, password=password))
    r = client.post(
        f"{API}/login/access-token", data={"username": email, "password": password}
    )
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _save(client: TestClient, headers: dict[str, str], kind: ShareKind) -> dict:
    r = client.post(kind.collection, json=kind.payload, headers=headers)
    assert r.status_code == 201, r.text
    return r.json()


def _share(
    client: TestClient, headers: dict[str, str], kind: ShareKind, record_id: str
) -> str:
    r = client.post(kind.share_path(record_id), headers=headers)
    assert r.status_code == 200, r.text
    return r.json()["share_id"]


@pytest.fixture
def owner(client: TestClient, db: Session) -> dict[str, str]:
    return _auth_headers(client, db)


@pytest.fixture
def other_user(client: TestClient, db: Session) -> dict[str, str]:
    return _auth_headers(client, db)


@pytest.mark.parametrize("kind", KINDS, ids=KIND_IDS)
class TestShareLinks:
    def test_save_does_not_create_share(
        self, client: TestClient, owner: dict[str, str], kind: ShareKind
    ) -> None:
        saved = _save(client, owner, kind)
        assert saved["share_id"] is None
        detail = client.get(f"{kind.collection}/{saved['id']}", headers=owner)
        assert detail.json()["share_id"] is None

    def test_create_share_is_idempotent_and_public(
        self, client: TestClient, owner: dict[str, str], kind: ShareKind
    ) -> None:
        saved = _save(client, owner, kind)
        share_id = _share(client, owner, kind, saved["id"])
        assert share_id
        assert _share(client, owner, kind, saved["id"]) == share_id

        detail = client.get(f"{kind.collection}/{saved['id']}", headers=owner)
        assert detail.json()["share_id"] == share_id

        client.cookies.clear()
        public = client.get(kind.public_path(share_id))
        assert public.status_code == 200
        body = public.json()
        for key in kind.public_keys:
            assert key in body
        for key in (*ALWAYS_PRIVATE, *kind.private_keys):
            assert key not in body, key

    def test_revoke_makes_public_link_404(
        self, client: TestClient, owner: dict[str, str], kind: ShareKind
    ) -> None:
        saved = _save(client, owner, kind)
        share_id = _share(client, owner, kind, saved["id"])

        r = client.delete(kind.share_path(saved["id"]), headers=owner)
        assert r.status_code == 204
        assert client.get(kind.public_path(share_id)).status_code == 404
        detail = client.get(f"{kind.collection}/{saved['id']}", headers=owner)
        assert detail.json()["share_id"] is None
        # Revoking again is a no-op
        r = client.delete(kind.share_path(saved["id"]), headers=owner)
        assert r.status_code == 204

    def test_reshare_creates_a_new_link(
        self, client: TestClient, owner: dict[str, str], kind: ShareKind
    ) -> None:
        saved = _save(client, owner, kind)
        first = _share(client, owner, kind, saved["id"])
        client.delete(kind.share_path(saved["id"]), headers=owner)
        second = _share(client, owner, kind, saved["id"])
        assert second != first
        assert client.get(kind.public_path(first)).status_code == 404
        assert client.get(kind.public_path(second)).status_code == 200

    def test_other_user_cannot_share_or_revoke(
        self,
        client: TestClient,
        owner: dict[str, str],
        other_user: dict[str, str],
        kind: ShareKind,
    ) -> None:
        saved = _save(client, owner, kind)
        r = client.post(kind.share_path(saved["id"]), headers=other_user)
        assert r.status_code == 404
        detail = client.get(f"{kind.collection}/{saved['id']}", headers=owner)
        assert detail.json()["share_id"] is None

        share_id = _share(client, owner, kind, saved["id"])
        r = client.delete(kind.share_path(saved["id"]), headers=other_user)
        assert r.status_code == 404
        assert client.get(kind.public_path(share_id)).status_code == 200

    def test_share_requires_auth(
        self, client: TestClient, owner: dict[str, str], kind: ShareKind
    ) -> None:
        saved = _save(client, owner, kind)
        client.cookies.clear()
        assert client.post(kind.share_path(saved["id"])).status_code == 401
        assert client.delete(kind.share_path(saved["id"])).status_code == 401

    def test_deleting_the_calculation_removes_the_link(
        self, client: TestClient, owner: dict[str, str], kind: ShareKind
    ) -> None:
        saved = _save(client, owner, kind)
        share_id = _share(client, owner, kind, saved["id"])
        r = client.delete(f"{kind.collection}/{saved['id']}", headers=owner)
        assert r.status_code == 204
        assert client.get(kind.public_path(share_id)).status_code == 404

    def test_unknown_share_id_is_404(self, client: TestClient, kind: ShareKind) -> None:
        assert client.get(kind.public_path("doesNotExist")).status_code == 404


def test_public_financing_view_does_not_echo_inputs(
    client: TestClient, owner: dict[str, str]
) -> None:
    """Values and wording tied to the hidden inputs stay out of the JSON."""
    kind = KINDS[1]
    saved = _save(client, owner, kind)
    share_id = _share(client, owner, kind, saved["id"])

    text = client.get(kind.public_path(share_id)).text
    for needle in ("4321", "543.0", "SCHUFA credit rating", "non_eu", "Improve"):
        assert needle not in text, needle
