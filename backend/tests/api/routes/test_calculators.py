"""Tests for Property Evaluation /calculate endpoint."""

import uuid
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app import crud
from app.core.config import settings
from app.models import SubscriptionTier, User, UserCreate
from app.models.notification import Notification
from app.models.property_evaluation import PropertyEvaluation
from tests.utils.utils import random_email, random_lower_string

BASE = f"{settings.API_V1_STR}/calculators/property-evaluations"

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _calculate_payload(**overrides) -> dict:
    """Return a valid POST body for the /calculate endpoint."""
    defaults = {
        "square_meters": 25.7,
        "purchase_price": 95_000.0,
        "rent_per_m2": 22.0,
        "parking_space_rent": 50.0,
        "broker_fee_percent": 3.57,
        "notary_fee_percent": 1.5,
        "land_registry_fee_percent": 0.5,
        "property_transfer_tax_percent": 5.0,
        "base_allocable_costs": 105.0,
        "property_tax_monthly": 5.0,
        "base_non_allocable_costs": 42.0,
        "reserves_monthly": 20.0,
        "building_share_percent": 70.0,
        "afa_rate_percent": 8.0,
        "loan_percent": 100.0,
        "interest_rate_percent": 5.05,
        "initial_repayment_rate_percent": 1.5,
        "personal_taxable_income": 100_000.0,
        "marginal_tax_rate_percent": 42.0,
        "start_year": 2025,
        "analysis_years": 11,
    }
    defaults.update(overrides)
    return defaults


# ---------------------------------------------------------------------------
# POST /property-evaluations/calculate
# ---------------------------------------------------------------------------


class TestCalculateEndpoint:
    """Tests for the /calculate endpoint (no auth)."""

    def test_returns_200(self, client: TestClient) -> None:
        """Test that a valid request returns 200."""
        r = client.post(f"{BASE}/calculate", json=_calculate_payload())
        assert r.status_code == 200

    def test_invalid_token_is_401_not_free_view(self, client: TestClient) -> None:
        """A stale token must not silently fall back to the free view (#312)."""
        r = client.post(
            f"{BASE}/calculate",
            json=_calculate_payload(),
            headers={"Authorization": "Bearer not-a-valid-token"},
        )
        assert r.status_code == 401
        assert r.headers.get("WWW-Authenticate") == "Bearer"

    def test_expired_session_cookie_is_401(self, client: TestClient) -> None:
        """The access_token cookie is gone but the refresh cookie remains."""
        client.cookies.set("refresh_token", "some-refresh-token")
        try:
            r = client.post(f"{BASE}/calculate", json=_calculate_payload())
        finally:
            client.cookies.clear()
        assert r.status_code == 401
        assert r.headers.get("WWW-Authenticate") == "Bearer"

    def test_response_contains_expected_keys(self, client: TestClient) -> None:
        """Test that response has all major sections."""
        r = client.post(f"{BASE}/calculate", json=_calculate_payload())
        data = r.json()

        assert "price_per_m2" in data
        assert "total_closing_costs" in data
        assert "total_investment" in data
        assert "loan_amount" in data
        assert "gross_rental_yield" in data
        assert "monthly_cashflow_after_tax" in data
        assert "annual_rows" in data

    def test_price_per_m2(self, client: TestClient) -> None:
        """Test price per m2 calculation: 95000 / 25.7 ~ 3696.50."""
        r = client.post(f"{BASE}/calculate", json=_calculate_payload())
        data = r.json()
        assert abs(data["price_per_m2"] - 3696.50) < 1.0

    def test_total_closing_costs(self, client: TestClient) -> None:
        """Test total closing costs calculation."""
        r = client.post(f"{BASE}/calculate", json=_calculate_payload())
        data = r.json()
        # (3.57 + 1.5 + 0.5 + 5.0) / 100 * 95000 = 10041.50
        assert abs(data["total_closing_costs"] - 10041.50) < 0.1

    def test_annual_rows_count(
        self, client: TestClient, superuser_token_headers: dict[str, str]
    ) -> None:
        """Test that annual_rows has the expected number of rows (full report)."""
        r = client.post(
            f"{BASE}/calculate",
            json=_calculate_payload(),
            headers=superuser_token_headers,
        )
        data = r.json()
        assert len(data["annual_rows"]) == 11

    def test_percent_to_decimal_conversion(self, client: TestClient) -> None:
        """Test that percent-scale inputs are correctly converted to decimals."""
        r = client.post(f"{BASE}/calculate", json=_calculate_payload())
        data = r.json()
        # gross_rental_yield should be decimal (e.g. ~0.07), not percent
        assert data["gross_rental_yield"] < 1.0

    def test_rejects_zero_purchase_price(self, client: TestClient) -> None:
        """Test that zero purchase price returns 400."""
        r = client.post(
            f"{BASE}/calculate",
            json=_calculate_payload(purchase_price=0),
        )
        assert r.status_code == 400

    def test_rejects_zero_square_meters(self, client: TestClient) -> None:
        """Test that zero square meters returns 400."""
        r = client.post(
            f"{BASE}/calculate",
            json=_calculate_payload(square_meters=0),
        )
        assert r.status_code == 400

    def test_defaults_work_with_minimal_input(self, client: TestClient) -> None:
        """Test that sending only required fields uses defaults for the rest."""
        minimal = {"purchase_price": 100_000, "square_meters": 50}
        r = client.post(f"{BASE}/calculate", json=minimal)
        assert r.status_code == 200
        data = r.json()
        assert data["price_per_m2"] == 2000.0

    def test_loan_amount(self, client: TestClient) -> None:
        """Test loan amount: 100% of 95000 = 95000."""
        r = client.post(f"{BASE}/calculate", json=_calculate_payload())
        data = r.json()
        assert abs(data["loan_amount"] - 95_000.0) < 0.1

    def test_rejects_negative_purchase_price(self, client: TestClient) -> None:
        """Test that negative purchase price returns 400."""
        r = client.post(
            f"{BASE}/calculate",
            json=_calculate_payload(purchase_price=-50_000),
        )
        assert r.status_code == 400

    def test_rejects_purchase_price_above_max(self, client: TestClient) -> None:
        """Test that purchase_price above 100M EUR returns 422."""
        r = client.post(
            f"{BASE}/calculate",
            json=_calculate_payload(purchase_price=100_000_001.0),
        )
        assert r.status_code == 422

    def test_purchase_price_at_max_boundary_returns_200(
        self, client: TestClient
    ) -> None:
        """Test that purchase_price exactly at 100M EUR is accepted."""
        r = client.post(
            f"{BASE}/calculate",
            json=_calculate_payload(purchase_price=100_000_000.0, square_meters=50.0),
        )
        assert r.status_code == 200


# ---------------------------------------------------------------------------
# ROI calculator range validation
# ---------------------------------------------------------------------------

ROI_BASE = f"{settings.API_V1_STR}/calculators/roi"


def _roi_scenario(**overrides) -> dict:
    """Return a valid ROICalculationCreate payload dict."""
    base: dict = {
        "purchase_price": 200_000.0,
        "down_payment": 50_000.0,
        "monthly_rent": 1_000.0,
        "monthly_expenses": 200.0,
        "annual_appreciation": 2.0,
        "vacancy_rate": 5.0,
        "mortgage_rate": 4.0,
        "mortgage_term": 25,
    }
    base.update(overrides)
    return base


def _roi_compare_payload(scenario_overrides: dict | None = None) -> dict:
    """Return a valid ROI compare request with two scenarios.

    Overrides are applied only to the first scenario so a single-field
    change is isolated and the second scenario stays valid.
    """
    s1 = _roi_scenario(**(scenario_overrides or {}))
    s2 = _roi_scenario(purchase_price=300_000.0, down_payment=60_000.0)
    return {"scenarios": [s1, s2]}


class TestROIRangeValidation:
    """Server-side range validation for ROI calculator inputs."""

    def test_purchase_price_above_max_returns_422(self, client: TestClient) -> None:
        r = client.post(
            f"{ROI_BASE}/compare",
            json=_roi_compare_payload({"purchase_price": 100_000_001.0}),
        )
        assert r.status_code == 422

    def test_purchase_price_at_max_boundary_returns_200(
        self, client: TestClient
    ) -> None:
        r = client.post(
            f"{ROI_BASE}/compare",
            json=_roi_compare_payload(
                {"purchase_price": 100_000_000.0, "down_payment": 10_000_000.0}
            ),
        )
        assert r.status_code == 200

    def test_monthly_rent_above_max_returns_422(self, client: TestClient) -> None:
        r = client.post(
            f"{ROI_BASE}/compare",
            json=_roi_compare_payload({"monthly_rent": 100_001.0}),
        )
        assert r.status_code == 422

    def test_monthly_rent_at_max_boundary_returns_200(self, client: TestClient) -> None:
        r = client.post(
            f"{ROI_BASE}/compare",
            json=_roi_compare_payload({"monthly_rent": 100_000.0}),
        )
        assert r.status_code == 200

    def test_mortgage_rate_above_30_returns_422(self, client: TestClient) -> None:
        r = client.post(
            f"{ROI_BASE}/compare",
            json=_roi_compare_payload({"mortgage_rate": 30.01}),
        )
        assert r.status_code == 422

    def test_mortgage_rate_at_30_boundary_returns_200(self, client: TestClient) -> None:
        r = client.post(
            f"{ROI_BASE}/compare",
            json=_roi_compare_payload({"mortgage_rate": 30.0}),
        )
        assert r.status_code == 200

    def test_down_payment_exceeds_purchase_price_returns_422(
        self, client: TestClient
    ) -> None:
        r = client.post(
            f"{ROI_BASE}/compare",
            json=_roi_compare_payload(
                {"purchase_price": 100_000.0, "down_payment": 100_001.0}
            ),
        )
        assert r.status_code == 422

    def test_down_payment_equal_to_purchase_price_returns_200(
        self, client: TestClient
    ) -> None:
        """100% cash purchase (down_payment == purchase_price) is valid."""
        r = client.post(
            f"{ROI_BASE}/compare",
            json=_roi_compare_payload(
                {"purchase_price": 200_000.0, "down_payment": 200_000.0}
            ),
        )
        assert r.status_code == 200


# ---------------------------------------------------------------------------
# Red flags + saved-evaluation limit
# ---------------------------------------------------------------------------


class TestSavedNotificationLinks:
    """The "saved" notification opens the saved calculation, not an empty tab."""

    def _action_url(
        self, client: TestClient, db: Session, headers: dict[str, str], title: str
    ) -> str:
        me = client.get(f"{settings.API_V1_STR}/users/me", headers=headers).json()
        notifications = db.exec(
            select(Notification).where(
                Notification.user_id == uuid.UUID(me["id"]),
                Notification.title == title,
            )
        ).all()
        assert len(notifications) == 1
        return notifications[0].action_url

    def test_hidden_costs_links_to_the_saved_calculation(
        self, client: TestClient, db: Session
    ) -> None:
        headers = _new_user_headers(client, db)
        r = client.post(
            f"{settings.API_V1_STR}/calculators/hidden-costs",
            headers=headers,
            json={
                "property_price": 400_000,
                "state_code": "BE",
                "property_type": "apartment",
                "include_agent": True,
                "renovation_level": "light",
                "include_moving": True,
            },
        )
        assert r.status_code == 201, r.text
        url = self._action_url(client, db, headers, "Calculation Saved")
        assert url == f"/calculators?tab=costs&saved={r.json()['id']}"

    def test_roi_links_to_the_saved_calculation(
        self, client: TestClient, db: Session
    ) -> None:
        headers = _new_user_headers(client, db)
        r = client.post(ROI_BASE, headers=headers, json=_roi_scenario())
        assert r.status_code == 201, r.text
        url = self._action_url(client, db, headers, "ROI Calculation Saved")
        assert url == f"/calculators?tab=roi&saved={r.json()['id']}"

    def test_ownership_links_to_the_saved_comparison(
        self, client: TestClient, db: Session
    ) -> None:
        headers = _new_user_headers(client, db)
        r = client.post(
            f"{settings.API_V1_STR}/calculators/ownership-comparison",
            headers=headers,
            json={
                "num_properties": 3,
                "annual_rental_income": 60_000.0,
                "personal_marginal_tax_rate": 42.0,
                "annual_appreciation": 3.0,
                "holding_period": 15,
                "total_property_value": 1_000_000.0,
            },
        )
        assert r.status_code == 201, r.text
        url = self._action_url(client, db, headers, "Ownership Comparison Saved")
        assert url == f"/calculators?tab=ownership&saved={r.json()['id']}"


class TestCalculateRedFlags:
    """/calculate returns red flags and the operating/sale split."""

    def test_returns_red_flags_with_state(
        self, client: TestClient, superuser_token_headers: dict[str, str]
    ) -> None:
        r = client.post(
            f"{BASE}/calculate",
            headers=superuser_token_headers,
            json=_calculate_payload(
                square_meters=62.0,
                purchase_price=299_000.0,
                rent_per_m2=13.5,
                state_code="BE",
            ),
        )
        assert r.status_code == 200
        data = r.json()
        codes = [f["code"] for f in data["red_flags"]]
        assert "high_price_factor" in codes
        for flag in data["red_flags"]:
            assert {"code", "severity", "title", "detail", "ask"} <= flag.keys()
        assert "total_operating_cf_after_tax" in data
        assert "exit_net_sale_proceeds" in data


_FLAGGED = {
    "square_meters": 62.0,
    "purchase_price": 299_000.0,
    "rent_per_m2": 13.5,
    "state_code": "BE",
    "reserves_monthly": 0.0,
    "loan_percent": 110.0,
}

_MULTI_YEAR = (
    "total_operational_cf",
    "total_financing_cf",
    "total_net_cf_before_tax",
    "total_net_cf_after_tax",
    "total_operating_cf_after_tax",
    "exit_net_sale_proceeds",
    "total_equity_invested",
    "final_equity_kpi",
)


class TestCalculateFreeVsPass:
    """#312 / audit §5 Q2: free part vs. the full report with the pass."""

    def _calc(self, client: TestClient, headers: dict[str, str] | None = None) -> dict:
        r = client.post(
            f"{BASE}/calculate",
            json=_calculate_payload(**_FLAGGED),
            headers=headers or {},
        )
        assert r.status_code == 200
        return r.json()

    def _assert_free(self, data: dict, full: dict) -> None:
        assert data["full_report"] is False
        # Free: monthly cashflow, cash needed, yields, top red flag.
        for key in (
            "monthly_cashflow_after_tax",
            "equity",
            "total_investment",
            "gross_rental_yield",
            "net_cold_rent_annual",
            "non_allocable_costs_monthly",
        ):
            assert data[key] == full[key]
        assert data["red_flags"] == full["red_flags"][:1]
        assert data["hidden_red_flags"] == len(full["red_flags"]) - 1
        # Pass only: multi-year model.
        assert data["annual_rows"] == []
        for key in _MULTI_YEAR:
            assert data[key] == 0

    def test_anonymous_gets_free_subset(
        self, client: TestClient, superuser_token_headers: dict[str, str]
    ) -> None:
        full = self._calc(client, superuser_token_headers)
        assert full["full_report"] is True
        assert full["hidden_red_flags"] == 0
        assert len(full["red_flags"]) >= 2
        assert len(full["annual_rows"]) == 11
        self._assert_free(self._calc(client), full)

    def test_free_account_gets_free_subset(
        self, client: TestClient, db: Session, superuser_token_headers: dict[str, str]
    ) -> None:
        full = self._calc(client, superuser_token_headers)
        self._assert_free(self._calc(client, _new_user_headers(client, db)), full)

    def test_expired_pass_gets_free_subset(
        self, client: TestClient, db: Session, superuser_token_headers: dict[str, str]
    ) -> None:
        full = self._calc(client, superuser_token_headers)
        headers = _new_user_headers(client, db, pass_code="buyer", pass_days=-1)
        self._assert_free(self._calc(client, headers), full)

    def test_pass_holder_gets_full_report(
        self, client: TestClient, db: Session
    ) -> None:
        data = self._calc(client, _new_user_headers(client, db, pass_code="buyer"))
        assert data["full_report"] is True
        assert len(data["annual_rows"]) == 11
        assert len(data["red_flags"]) >= 2

    def test_legacy_subscriber_gets_full_report(
        self, client: TestClient, db: Session
    ) -> None:
        headers = _new_user_headers(client, db, tier=SubscriptionTier.PREMIUM)
        assert self._calc(client, headers)["full_report"] is True

    def test_no_token_gets_the_free_view(self, client: TestClient) -> None:
        """No token is anonymous; a bad token is 401 (TestCalculateEndpoint)."""
        data = self._calc(client, {})
        assert data["full_report"] is False


class TestSavedEvaluationFreeView:
    """Saved evaluations: only the free part without a pass; sharing needs one."""

    def test_free_user_cannot_create_a_share_link(
        self, client: TestClient, db: Session, monkeypatch
    ) -> None:
        monkeypatch.setattr(settings, "FREE_SAVED_EVALUATION_LIMIT", 1)
        headers = _new_user_headers(client, db)
        r = client.post(BASE, headers=headers, json=_save_body())
        assert r.status_code == 201
        saved = r.json()
        assert saved["share_id"] is None
        assert saved["results"]["annual_rows"] == []
        assert len(saved["results"]["red_flags"]) <= 1

        r = client.post(f"{BASE}/{saved['id']}/share", headers=headers)
        assert r.status_code == 402
        assert r.json()["detail"]["code"] == "pass_required"

    def test_public_view_has_no_red_flags_or_yearly_rows(
        self, client: TestClient, db: Session
    ) -> None:
        """Even an owner with the pass shares property figures only (#312)."""
        headers = _new_user_headers(client, db, pass_code="buyer")
        saved = client.post(BASE, headers=headers, json=_save_body()).json()
        assert saved["results"]["annual_rows"]
        assert saved["results"]["red_flags"]

        r = client.post(f"{BASE}/{saved['id']}/share", headers=headers)
        assert r.status_code == 200
        share_id = r.json()["share_id"]

        public = client.get(f"{BASE}/share/{share_id}").json()
        assert public["purchase_price"] == 300_000.0
        for hidden in (
            "red_flags",
            "hidden_red_flags",
            "annual_rows",
            "results",
            "monthly_cashflow_after_tax",
        ):
            assert hidden not in public, hidden
        text = str(public).lower()
        assert "red_flag" not in text and "annual_rows" not in text

    def test_lapsed_pass_sees_free_part_and_can_revoke_the_link(
        self, client: TestClient, db: Session
    ) -> None:
        email = random_email()
        password = random_lower_string()
        user = crud.create_user(
            session=db, user_create=UserCreate(email=email, password=password)
        )
        user.pass_code = "buyer"
        user.pass_expires_at = datetime.now(timezone.utc) + timedelta(days=30)
        user.email_verified = True
        db.add(user)
        db.commit()
        headers = {
            "Authorization": "Bearer "
            + client.post(
                f"{settings.API_V1_STR}/login/access-token",
                data={"username": email, "password": password},
            ).json()["access_token"]
        }
        saved = client.post(BASE, headers=headers, json=_save_body()).json()
        assert saved["results"]["annual_rows"]
        share_id = client.post(f"{BASE}/{saved['id']}/share", headers=headers).json()[
            "share_id"
        ]

        user.pass_expires_at = datetime.now(timezone.utc) - timedelta(days=1)
        db.add(user)
        db.commit()

        r = client.get(f"{BASE}/{saved['id']}", headers=headers)
        assert r.status_code == 200
        assert r.json()["results"]["annual_rows"] == []
        assert r.json()["results"]["final_equity_kpi"] == 0
        # The owner still sees the link and can take it down.
        assert r.json()["share_id"] == share_id
        r = client.delete(f"{BASE}/{saved['id']}/share", headers=headers)
        assert r.status_code == 204
        assert client.get(f"{BASE}/share/{share_id}").status_code == 404


def _save_body(name: str = "Flat") -> dict:
    return {
        "name": name,
        "inputs": {
            "property_info": {"square_meters": 60.0, "purchase_price": 300_000.0},
            "rent": {"rent_per_sqm": 12.0},
            "operating_costs": {},
            "financing": {"loan_percent": 80.0},
        },
    }


class TestSavedEvaluationLimit:
    """Free accounts save FREE_SAVED_EVALUATION_LIMIT evaluations; passes unlimited."""

    def test_free_user_cannot_save_by_default(
        self, client: TestClient, db: Session
    ) -> None:
        """#312: saving is a pass feature; the calculator itself stays free."""
        assert settings.FREE_SAVED_EVALUATION_LIMIT == 0
        headers = _new_user_headers(client, db)
        r = client.post(BASE, headers=headers, json=_save_body())
        assert r.status_code == 402
        assert r.json()["detail"]["code"] == "pass_required"
        assert r.json()["detail"]["limit"] == 0
        assert "pass" in r.json()["detail"]["message"]

    def test_pass_holder_unlimited(self, client: TestClient, db: Session) -> None:
        headers = _new_user_headers(client, db, pass_code="buyer")
        for _ in range(2):
            r = client.post(BASE, headers=headers, json=_save_body())
            assert r.status_code == 201
        assert client.get(BASE, headers=headers).json()["limit"] is None

    def test_lifetime_pass_holder_unlimited(
        self, client: TestClient, db: Session
    ) -> None:
        headers = _new_user_headers(client, db, pass_code="buyer", pass_days=None)
        assert client.post(BASE, headers=headers, json=_save_body()).status_code == 201

    def test_expired_pass_is_free(self, client: TestClient, db: Session) -> None:
        headers = _new_user_headers(client, db, pass_code="buyer", pass_days=-1)
        r = client.post(BASE, headers=headers, json=_save_body())
        assert r.status_code == 402

    def test_free_user_limited_to_three(
        self, client: TestClient, db: Session, monkeypatch
    ) -> None:
        monkeypatch.setattr(settings, "FREE_SAVED_EVALUATION_LIMIT", 3)
        headers = _new_user_headers(client, db)
        for i in range(3):
            r = client.post(BASE, headers=headers, json=_save_body(f"Flat {i}"))
            assert r.status_code == 201

        r = client.get(BASE, headers=headers)
        assert r.json()["limit"] == 3
        assert r.json()["remaining"] == 0

        r = client.post(BASE, headers=headers, json=_save_body("Flat 4"))
        assert r.status_code == 402
        assert r.json()["detail"]["code"] == "evaluation_limit_reached"
        assert r.json()["detail"]["limit"] == 3

    def test_deleting_frees_a_slot(
        self, client: TestClient, db: Session, monkeypatch
    ) -> None:
        monkeypatch.setattr(settings, "FREE_SAVED_EVALUATION_LIMIT", 3)
        headers = _new_user_headers(client, db)
        ids = [
            client.post(BASE, headers=headers, json=_save_body()).json()["id"]
            for _ in range(3)
        ]
        client.delete(f"{BASE}/{ids[0]}", headers=headers)
        r = client.post(BASE, headers=headers, json=_save_body())
        assert r.status_code == 201

    def test_premium_user_unlimited(self, client: TestClient, db: Session) -> None:
        headers = _new_user_headers(client, db, tier=SubscriptionTier.PREMIUM)
        for _ in range(4):
            r = client.post(BASE, headers=headers, json=_save_body())
            assert r.status_code == 201
        r = client.get(BASE, headers=headers)
        assert r.json()["limit"] is None
        assert r.json()["remaining"] is None


def _flagged_save_body(name: str = "Berlin-Neukölln, 2 rooms") -> dict:
    """A saved evaluation that trips several red flags (see _FLAGGED)."""
    return {
        "name": name,
        "inputs": {
            "property_info": {
                "address": "Sonnenallee 100, Berlin",
                "square_meters": 62.0,
                "purchase_price": 299_000.0,
                "state_code": "BE",
            },
            "rent": {"rent_per_sqm": 13.5, "personal_taxable_income": 100_000.0},
            "operating_costs": {"reserves_portion": 0.0},
            "financing": {"loan_percent": 110.0},
        },
    }


def _user_and_headers(
    client: TestClient, db: Session, pass_days: int | None = 30
) -> tuple[User, dict[str, str]]:
    """A verified user with an active pass, and its auth headers."""
    email = random_email()
    password = random_lower_string()
    user = crud.create_user(
        session=db, user_create=UserCreate(email=email, password=password)
    )
    user.pass_code = "buyer"
    user.pass_expires_at = (
        None
        if pass_days is None
        else datetime.now(timezone.utc) + timedelta(days=pass_days)
    )
    user.email_verified = True
    db.add(user)
    db.commit()
    token = client.post(
        f"{settings.API_V1_STR}/login/access-token",
        data={"username": email, "password": password},
    ).json()["access_token"]
    return user, {"Authorization": f"Bearer {token}"}


def _end_pass(db: Session, user: User) -> None:
    user.pass_expires_at = datetime.now(timezone.utc) - timedelta(days=1)
    db.add(user)
    db.commit()


def _strip_list_results(db: Session, eval_id: str, *keys: str) -> None:
    """Make a saved row look like one saved before ``keys`` were stored."""
    evaluation = db.get(PropertyEvaluation, uuid.UUID(eval_id))
    assert evaluation is not None
    results = dict(evaluation.results)
    for key in keys:
        results.pop(key)
    evaluation.results = results
    db.add(evaluation)
    db.commit()


def _row(client: TestClient, headers: dict[str, str], eval_id: str) -> dict:
    r = client.get(BASE, headers=headers)
    assert r.status_code == 200
    rows = {row["id"]: row for row in r.json()["data"]}
    return rows[eval_id]


class TestSavedEvaluationList:
    """GET /property-evaluations: the figures the "Your properties" table needs."""

    def test_pass_holder_gets_cash_needed_and_all_flag_counts(
        self, client: TestClient, db: Session
    ) -> None:
        _, headers = _user_and_headers(client, db)
        saved = client.post(BASE, headers=headers, json=_flagged_save_body()).json()
        flags = saved["results"]["red_flags"]
        assert len(flags) >= 2

        row = _row(client, headers, saved["id"])
        assert row["cash_needed"] == saved["results"]["equity"]
        assert (
            row["cashflow_after_tax"] == saved["results"]["monthly_cashflow_after_tax"]
        )
        assert row["square_meters"] == 62.0
        assert row["state_code"] == "BE"
        assert row["address"] == "Sonnenallee 100, Berlin"
        assert row["red_flags_total"] == len(flags)
        assert row["red_flags_high"] == sum(f["severity"] == "high" for f in flags)
        assert row["red_flags_hidden"] == 0
        # The list stays a summary: no inputs, results or flag texts.
        assert "results" not in row and "inputs" not in row
        assert "red_flags" not in row

    def test_lapsed_pass_sees_only_the_top_flag(
        self, client: TestClient, db: Session
    ) -> None:
        """Free tier: the top red flag only, plus how many more the pass shows
        (the same count /calculate returns as hidden_red_flags)."""
        user, headers = _user_and_headers(client, db)
        saved = client.post(BASE, headers=headers, json=_flagged_save_body()).json()
        flags = saved["results"]["red_flags"]
        _end_pass(db, user)

        row = _row(client, headers, saved["id"])
        assert row["cash_needed"] == saved["results"]["equity"]
        assert (
            row["cashflow_after_tax"] == saved["results"]["monthly_cashflow_after_tax"]
        )
        assert row["red_flags_total"] == 1
        assert row["red_flags_high"] == (1 if flags[0]["severity"] == "high" else 0)
        assert row["red_flags_hidden"] == len(flags) - 1

    def test_free_user_who_never_paid_sees_only_the_top_flag(
        self, client: TestClient, db: Session, monkeypatch
    ) -> None:
        monkeypatch.setattr(settings, "FREE_SAVED_EVALUATION_LIMIT", 1)
        headers = _new_user_headers(client, db)
        saved = client.post(BASE, headers=headers, json=_flagged_save_body())
        assert saved.status_code == 201
        # The same flat saved with a pass, for the full flag count.
        _, paid = _user_and_headers(client, db)
        flags = client.post(BASE, headers=paid, json=_flagged_save_body()).json()[
            "results"
        ]["red_flags"]

        row = _row(client, headers, saved.json()["id"])
        assert row["red_flags_total"] == 1
        assert row["red_flags_high"] == (1 if flags[0]["severity"] == "high" else 0)
        assert row["red_flags_hidden"] == len(flags) - 1 > 0

    def test_journey_step_list_follows_the_same_split(
        self, client: TestClient, db: Session
    ) -> None:
        user, headers = _user_and_headers(client, db)
        journey = client.post(
            f"{settings.API_V1_STR}/journeys/",
            headers=headers,
            json={"title": "Flat", "questionnaire": {"property_use": "rent_out"}},
        )
        assert journey.status_code == 201
        step_id = journey.json()["steps"][0]["id"]
        body = _flagged_save_body() | {"journey_step_id": step_id}
        saved = client.post(BASE, headers=headers, json=body).json()
        flags = saved["results"]["red_flags"]

        def step_row() -> dict:
            r = client.get(f"{BASE}/step/{step_id}", headers=headers)
            assert r.status_code == 200
            return r.json()["data"][0]

        assert step_row()["red_flags_total"] == len(flags)
        _end_pass(db, user)
        row = step_row()
        assert row["red_flags_total"] == 1
        assert row["red_flags_hidden"] == len(flags) - 1
        assert row["cash_needed"] == saved["results"]["equity"]

    def test_superuser_and_legacy_subscriber_get_all_flags(
        self, client: TestClient, db: Session, superuser_token_headers: dict[str, str]
    ) -> None:
        legacy = _new_user_headers(client, db, tier=SubscriptionTier.PREMIUM)
        for headers in (superuser_token_headers, legacy):
            saved = client.post(BASE, headers=headers, json=_flagged_save_body()).json()
            row = _row(client, headers, saved["id"])
            assert row["red_flags_total"] == len(saved["results"]["red_flags"]) >= 2
            assert row["red_flags_hidden"] == 0

    def test_old_row_is_recomputed_and_backfilled(
        self, client: TestClient, db: Session
    ) -> None:
        """Rows saved before red flags or equity were stored get them from the
        stored inputs on first read, written back to the row."""
        _, headers = _user_and_headers(client, db)
        saved = client.post(BASE, headers=headers, json=_flagged_save_body()).json()
        _strip_list_results(db, saved["id"], "red_flags", "equity")

        row = _row(client, headers, saved["id"])
        assert row["cash_needed"] == saved["results"]["equity"]
        assert row["red_flags_total"] == len(saved["results"]["red_flags"])

        db.expire_all()
        stored = db.get(PropertyEvaluation, uuid.UUID(saved["id"])).results
        assert stored["equity"] == saved["results"]["equity"]
        assert stored["red_flags"] == saved["results"]["red_flags"]
        # Figures the user already saw are kept as stored.
        assert (
            stored["monthly_cashflow_after_tax"]
            == (saved["results"]["monthly_cashflow_after_tax"])
        )

    def test_old_row_seen_by_a_free_user(self, client: TestClient, db: Session) -> None:
        user, headers = _user_and_headers(client, db)
        saved = client.post(BASE, headers=headers, json=_flagged_save_body()).json()
        _strip_list_results(db, saved["id"], "red_flags")
        _end_pass(db, user)

        row = _row(client, headers, saved["id"])
        assert row["red_flags_total"] == 1
        assert row["red_flags_hidden"] == len(saved["results"]["red_flags"]) - 1 > 0

    def test_broken_row_gets_empty_figures_not_an_error(
        self, client: TestClient, db: Session
    ) -> None:
        _, headers = _user_and_headers(client, db)
        good = client.post(BASE, headers=headers, json=_flagged_save_body()).json()
        broken = client.post(BASE, headers=headers, json=_save_body()).json()
        evaluation = db.get(PropertyEvaluation, uuid.UUID(broken["id"]))
        assert evaluation is not None
        # Unusable inputs and no stored figures: nothing to recompute from.
        evaluation.inputs = {"property_info": {"purchase_price": 0}}
        evaluation.results = {"monthly_cashflow_after_tax": 0.0}
        db.add(evaluation)
        db.commit()

        row = _row(client, headers, broken["id"])
        for key in (
            "cash_needed",
            "red_flags_high",
            "red_flags_total",
            "red_flags_hidden",
        ):
            assert row[key] is None
        assert _row(client, headers, good["id"])["red_flags_total"] >= 2

    def test_no_flags_counts_zero(self, client: TestClient, db: Session) -> None:
        _, headers = _user_and_headers(client, db)
        body = _save_body()
        body["inputs"]["rent"]["rent_per_sqm"] = 30.0
        body["inputs"]["property_info"]["state_code"] = "BE"
        saved = client.post(BASE, headers=headers, json=body).json()
        row = _row(client, headers, saved["id"])
        assert row["red_flags_total"] == len(saved["results"]["red_flags"])
        assert row["red_flags_high"] == 0
        assert row["red_flags_hidden"] == 0


def _new_user_headers(
    client: TestClient,
    db: Session,
    tier: SubscriptionTier = SubscriptionTier.FREE,
    pass_code: str | None = None,
    pass_days: int | None = 30,
) -> dict[str, str]:
    email = random_email()
    password = random_lower_string()
    user = crud.create_user(
        session=db, user_create=UserCreate(email=email, password=password)
    )
    user.subscription_tier = tier
    if pass_code:
        user.pass_code = pass_code
        user.pass_expires_at = (
            None  # lifetime access
            if pass_days is None
            else datetime.now(timezone.utc) + timedelta(days=pass_days)
        )
    user.email_verified = True
    db.add(user)
    db.commit()
    r = client.post(
        f"{settings.API_V1_STR}/login/access-token",
        data={"username": email, "password": password},
    )
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


# ---------------------------------------------------------------------------
# Listing import
# ---------------------------------------------------------------------------

_LISTING = (
    "2-Zimmer-Wohnung, Sonnenallee 100, 12045 Berlin. Kaufpreis 299.000 €, "
    "Wohnfläche 62 m², Hausgeld 270 € monatlich."
)


class TestListingImport:
    """POST /property-evaluations/import/{text,pdf}."""

    def test_requires_pass(self, client: TestClient, db: Session) -> None:
        headers = _new_user_headers(client, db)
        r = client.post(f"{BASE}/import/text", headers=headers, json={"text": _LISTING})
        assert r.status_code == 402
        assert r.json()["detail"]["code"] == "pass_required"

    def test_requires_auth(self, client: TestClient) -> None:
        r = client.post(f"{BASE}/import/text", json={"text": _LISTING})
        assert r.status_code == 401

    def test_text_import_returns_fields(
        self, client: TestClient, db: Session, monkeypatch
    ) -> None:
        from app.services import listing_import_service as svc

        monkeypatch.setattr(svc, "_get_anthropic_client", lambda: object())
        monkeypatch.setattr(
            svc,
            "_call_claude",
            lambda _c, _t, _l="en": {"purchase_price_eur": 299000, "state_code": "BE"},
        )
        headers = _new_user_headers(client, db, pass_code="buyer")
        r = client.post(f"{BASE}/import/text", headers=headers, json={"text": _LISTING})
        assert r.status_code == 200
        assert r.json()["purchase_price_eur"] == 299000
        assert r.json()["state_code"] == "BE"

    def test_text_import_503_when_ai_unavailable(
        self, client: TestClient, db: Session, monkeypatch
    ) -> None:
        from app.services import listing_import_service as svc

        monkeypatch.setattr(svc, "_get_anthropic_client", lambda: None)
        headers = _new_user_headers(client, db, pass_code="buyer")
        r = client.post(f"{BASE}/import/text", headers=headers, json={"text": _LISTING})
        assert r.status_code == 503

    def test_short_text_422(self, client: TestClient, db: Session) -> None:
        headers = _new_user_headers(client, db, pass_code="buyer")
        r = client.post(f"{BASE}/import/text", headers=headers, json={"text": "hi"})
        assert r.status_code == 422

    def test_pdf_rejects_non_pdf(self, client: TestClient, db: Session) -> None:
        headers = _new_user_headers(client, db, pass_code="buyer")
        r = client.post(
            f"{BASE}/import/pdf",
            headers=headers,
            files={"file": ("expose.pdf", b"<html>nope</html>", "application/pdf")},
        )
        assert r.status_code == 422

    def test_pdf_import_returns_fields(
        self, client: TestClient, db: Session, monkeypatch
    ) -> None:
        from app.services import listing_import_service as svc

        monkeypatch.setattr(svc, "extract_pdf_text", lambda _b: _LISTING)
        monkeypatch.setattr(svc, "_get_anthropic_client", lambda: object())
        monkeypatch.setattr(
            svc, "_call_claude", lambda _c, _t, _l="en": {"living_space_sqm": 62}
        )
        headers = _new_user_headers(client, db, pass_code="buyer")
        r = client.post(
            f"{BASE}/import/pdf",
            headers=headers,
            files={"file": ("expose.pdf", b"%PDF-1.4 fake", "application/pdf")},
        )
        assert r.status_code == 200
        assert r.json()["living_space_sqm"] == 62


def test_saved_evaluation_notification_opens_that_evaluation(
    client: TestClient, db: Session
) -> None:
    """The "evaluation saved" notification links to the saved evaluation, not
    to an empty form."""
    from sqlmodel import select

    from app.models.notification import Notification

    user, headers = _user_and_headers(client, db)
    saved = client.post(BASE, headers=headers, json=_flagged_save_body()).json()

    note = db.exec(
        select(Notification)
        .where(Notification.user_id == user.id)
        .where(Notification.title == "Property Evaluation Saved")
    ).first()
    assert note is not None
    assert note.action_url == f"/evaluate?evaluation={saved['id']}"
