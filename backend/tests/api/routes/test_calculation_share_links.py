"""Opt-in share links for saved calculations and property evaluations.

Saving is private. The owner creates a link with POST .../{id}/share and
revokes it with DELETE .../{id}/share. The public GET .../share/{share_id}
returns a minimal view and 404 once the link is revoked.
"""

from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from app import crud
from app.core.config import settings
from app.models import UserCreate
from app.schemas.financing import loan_estimate_band
from app.schemas.ownership_comparison import advantage_percent
from app.services.share_link_service import PUBLIC_SHARE_HEADERS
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
            "max_loan_estimate",
            "employment_score",
            "schufa_score",
            "residency_score",
            "document_checklist",
        ),
        public_keys=("total_score", "likelihood_label", "max_loan_band"),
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
            "annual_appreciation",
            "holding_period",
            "private",
            "gmbh",
            "gmbh_advantage_at_exit",
            "results",
        ),
        public_keys=("recommendation", "advantage_percent", "breakeven_year"),
    ),
    ShareKind(
        name="evaluation",
        collection=f"{API}/calculators/property-evaluations",
        payload={
            "name": "Shared flat",
            "inputs": {
                "property_info": {
                    "address": "Sonnenallee 100, 12045 Berlin",
                    "square_meters": 60.0,
                    "purchase_price": 300_000.0,
                },
                "rent": {
                    "rent_per_sqm": 12.0,
                    "personal_taxable_income": 87_654.0,
                    "marginal_tax_rate_percent": 42.0,
                },
                "operating_costs": {},
                "financing": {"loan_percent": 80.0},
            },
        },
        private_keys=(
            "inputs",
            "results",
            "journey_step_id",
            "state_code",
            "cashflow_after_tax",
            "return_on_equity",
            "is_positive_cashflow",
        ),
        public_keys=("purchase_price", "gross_rental_yield", "monthly_cashflow_pretax"),
    ),
]

KIND_IDS = [k.name for k in KINDS]
ALWAYS_PRIVATE = ("id", "share_id", "user_id")


def _auth_headers(
    client: TestClient, db: Session, *, with_pass: bool = False
) -> dict[str, str]:
    """Create a fresh user and return bearer headers.

    ``with_pass``: the user holds an active HeimPath Pass, which saving and
    sharing property evaluations need (#312).
    """
    email, password = random_email(), random_lower_string()
    user = crud.create_user(
        session=db, user_create=UserCreate(email=email, password=password)
    )
    if with_pass:
        user.pass_code = "buyer"
        user.pass_expires_at = datetime.now(timezone.utc) + timedelta(days=30)
        db.add(user)
        db.commit()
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
    return _auth_headers(client, db, with_pass=True)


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

    def test_public_view_is_not_cached_or_indexed(
        self, client: TestClient, owner: dict[str, str], kind: ShareKind
    ) -> None:
        saved = _save(client, owner, kind)
        share_id = _share(client, owner, kind, saved["id"])

        client.cookies.clear()
        response = client.get(kind.public_path(share_id))
        assert response.status_code == 200
        for header, value in PUBLIC_SHARE_HEADERS.items():
            assert response.headers[header] == value
        assert "noindex" in response.headers["X-Robots-Tag"]

    def test_unknown_share_id_is_404(self, client: TestClient, kind: ShareKind) -> None:
        response = client.get(kind.public_path("doesNotExist"))
        assert response.status_code == 404
        for header, value in PUBLIC_SHARE_HEADERS.items():
            assert response.headers[header] == value

    def test_revoked_link_404_is_not_cached_or_indexed(
        self, client: TestClient, owner: dict[str, str], kind: ShareKind
    ) -> None:
        saved = _save(client, owner, kind)
        share_id = _share(client, owner, kind, saved["id"])
        client.delete(kind.share_path(saved["id"]), headers=owner)

        client.cookies.clear()
        response = client.get(kind.public_path(share_id))
        assert response.status_code == 404
        for header, value in PUBLIC_SHARE_HEADERS.items():
            assert response.headers[header] == value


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


def test_public_financing_view_has_exactly_the_minimal_keys(
    client: TestClient, owner: dict[str, str]
) -> None:
    """Only the overall result and a coarse loan band are public."""
    kind = KINDS[1]
    saved = _save(client, owner, kind)
    share_id = _share(client, owner, kind, saved["id"])

    body = client.get(kind.public_path(share_id)).json()
    assert set(body) == {
        "name",
        "total_score",
        "likelihood_label",
        "max_loan_band",
        "created_at",
    }
    assert body["max_loan_band"] == loan_estimate_band(saved["max_loan_estimate"])
    assert str(int(saved["max_loan_estimate"])) not in str(body)


@pytest.mark.parametrize(
    ("estimate", "band"),
    [
        (0, "€0–€50k"),
        (-1_000, "€0–€50k"),
        (49_999.99, "€0–€50k"),
        (50_000, "€50k–€100k"),
        (212_345, "€200k–€250k"),
        (999_999, "€950k–€1.0M"),
        (1_000_000, "€1.0M–€1.05M"),
        (1_234_567, "€1.2M–€1.25M"),
        (2_960_000, "€2.95M–€3.0M"),
    ],
)
def test_loan_estimate_band(estimate: float, band: str) -> None:
    assert loan_estimate_band(estimate) == band


def test_public_evaluation_view_has_exactly_the_property_figures(
    client: TestClient, owner: dict[str, str]
) -> None:
    """No address, tax inputs, after-tax figures or yearly table."""
    kind = KINDS[3]
    saved = _save(client, owner, kind)
    share_id = _share(client, owner, kind, saved["id"])

    response = client.get(kind.public_path(share_id))
    body = response.json()
    assert set(body) == {
        "name",
        "created_at",
        "square_meters",
        "purchase_price",
        "price_per_m2",
        "total_closing_costs",
        "total_investment",
        "total_cold_rent_monthly",
        "warm_rent_monthly",
        "total_hausgeld_monthly",
        "non_allocable_costs_monthly",
        "loan_percent",
        "interest_rate_percent",
        "monthly_debt_service",
        "gross_rental_yield",
        "factor_cold_rent_vs_price",
        "monthly_cashflow_pretax",
    }
    assert body["purchase_price"] == 300_000.0
    assert body["loan_percent"] == 80.0
    assert body["monthly_cashflow_pretax"] == pytest.approx(
        saved["results"]["monthly_cashflow_pretax"]
    )
    for needle in ("Sonnenallee", "12045", "87654", "after_tax", "annual_rows"):
        assert needle not in response.text, needle


def test_sharing_does_not_add_saved_evaluations(
    client: TestClient, owner: dict[str, str]
) -> None:
    """Creating, revoking and re-creating a link keeps one saved evaluation."""
    kind = KINDS[3]
    collection = kind.collection
    before = client.get(collection, headers=owner).json()
    saved = _save(client, owner, kind)
    _share(client, owner, kind, saved["id"])
    client.delete(kind.share_path(saved["id"]), headers=owner)
    _share(client, owner, kind, saved["id"])

    after = client.get(collection, headers=owner).json()
    assert after["count"] == before["count"] + 1


def test_free_user_shares_calculations_but_not_evaluations(
    client: TestClient, db: Session
) -> None:
    """Sharing a calculation is free; sharing an evaluation needs the pass."""
    free = _auth_headers(client, db)
    hidden_costs = KINDS[0]
    saved = _save(client, free, hidden_costs)
    assert _share(client, free, hidden_costs, saved["id"])

    evaluations = KINDS[3]
    r = client.post(evaluations.collection, json=evaluations.payload, headers=free)
    assert r.status_code == 402  # saving needs the pass by default


def test_public_ownership_view_is_relative_only(
    client: TestClient, owner: dict[str, str]
) -> None:
    """No euro amounts or assumptions: they would reveal the hidden inputs."""
    kind = KINDS[2]
    saved = _save(client, owner, kind)
    share_id = _share(client, owner, kind, saved["id"])

    response = client.get(kind.public_path(share_id))
    body = response.json()
    assert set(body) == {
        "name",
        "recommended_structure",
        "advantage_percent",
        "breakeven_year",
        "recommendation",
        "created_at",
    }
    assert body["recommended_structure"] in {"gmbh", "private", "similar"}
    assert body["advantage_percent"] == advantage_percent(
        saved["private_total_wealth"], saved["gmbh_total_wealth"]
    )

    # Every number in the response is a percentage or a year
    numbers = [v for v in body.values() if isinstance(v, int | float)]
    assert all(abs(n) < 1_000 for n in numbers), numbers
    # No euro figure from the saved results leaks in any form
    results = saved["results"]
    for scenario in ("private", "gmbh"):
        for key in ("total_net_rental_income", "capital_gains_tax", "total_wealth"):
            figure = round(results[scenario][key])
            if abs(figure) >= 1_000:  # small values (e.g. 0) match dates
                assert str(figure) not in response.text, key
    assert "€" not in response.text


@pytest.mark.parametrize(
    ("private", "gmbh", "expected"),
    [
        (1_000_000, 1_100_000, 10.0),
        (1_100_000, 1_000_000, 10.0),
        (500_000, 500_000, 0.0),
        (0, 100_000, None),
        (-50_000, 100_000, None),
    ],
)
def test_advantage_percent(private: float, gmbh: float, expected: float | None) -> None:
    assert advantage_percent(private, gmbh) == expected


def test_roi_calculations_are_private_with_no_public_route(
    client: TestClient, owner: dict[str, str], db: Session
) -> None:
    """ROI saves create no share id, and there is no public ROI endpoint."""
    from app.main import app
    from app.models.roi import ROICalculation

    r = client.post(
        f"{API}/calculators/roi",
        headers=owner,
        json={
            "purchase_price": 200_000.0,
            "down_payment": 50_000.0,
            "monthly_rent": 1_000.0,
            "monthly_expenses": 200.0,
            "annual_appreciation": 2.0,
            "vacancy_rate": 5.0,
            "mortgage_rate": 4.0,
            "mortgage_term": 25,
        },
    )
    assert r.status_code == 201, r.text
    assert "share_id" not in r.json()
    record = db.get(ROICalculation, r.json()["id"])
    assert record is not None
    assert record.share_id is None

    paths = {getattr(route, "path", "") for route in app.routes}
    assert f"{API}/calculators/roi/share/{{share_id}}" not in paths
