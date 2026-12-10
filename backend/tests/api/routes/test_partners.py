"""Click log for affiliate partner cards (task #314)."""

import re
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.core.config import settings
from app.core.partners import PARTNER_CALCULATORS, PARTNER_IDS
from app.models import PartnerClick
from app.services.rate_limit_service import RateLimitInfo

API = f"{settings.API_V1_STR}/partners"
PARTNERS_TS = (
    Path(__file__).resolve().parents[4] / "frontend/src/common/constants/partners.ts"
)

CLICK = {
    "partner": "hypofriend",
    "category": "mortgage",
    "placement": "calculator_result",
    "calculator": "rent_vs_buy",
}


def _count(db: Session, **where: str) -> int:
    db.expire_all()
    rows = db.exec(select(PartnerClick)).all()
    return sum(all(getattr(r, k) == v for k, v in where.items()) for r in rows)


def test_click_is_logged_without_personal_data(client: TestClient, db: Session) -> None:
    before = _count(db, calculator="rent_vs_buy")
    r = client.post(f"{API}/click", json=CLICK)

    assert r.status_code == 204
    assert _count(db, calculator="rent_vs_buy") == before + 1
    columns = set(PartnerClick.__table__.columns.keys())
    assert columns == {
        "id",
        "partner",
        "category",
        "placement",
        "calculator",
        "created_at",
        "updated_at",
    }


def test_unknown_values_are_rejected(client: TestClient) -> None:
    for field, value in [
        ("partner", "evil-bank"),
        ("category", "crypto"),
        ("placement", "popup"),
        ("calculator", "https://example.com"),
    ]:
        r = client.post(f"{API}/click", json={**CLICK, field: value})
        assert r.status_code == 422, field


def test_click_is_rate_limited(client: TestClient) -> None:
    locked = RateLimitInfo(
        is_locked=True, attempts_remaining=0, lockout_expires_at=None
    )
    with patch(
        "app.services.rate_limit_service.record_click_attempt", return_value=locked
    ):
        r = client.post(f"{API}/click", json=CLICK)
    assert r.status_code == 429
    assert r.headers["Retry-After"] == "60"


def test_report_counts_clicks_per_partner_and_day(
    client: TestClient, superuser_token_headers: dict[str, str]
) -> None:
    body = {**CLICK, "calculator": "affordability", "partner": "drklein"}
    client.post(f"{API}/click", json=body)
    client.post(f"{API}/click", json=body)

    r = client.get(f"{API}/clicks?days=1", headers=superuser_token_headers)

    assert r.status_code == 200
    rows = [
        row
        for row in r.json()["data"]
        if row["partner"] == "drklein" and row["calculator"] == "affordability"
    ]
    assert rows and rows[0]["clicks"] >= 2
    assert len(rows[0]["day"]) == 10  # YYYY-MM-DD


def test_report_is_superuser_only(
    client: TestClient, normal_user_token_headers: dict[str, str]
) -> None:
    assert client.get(f"{API}/clicks").status_code == 401
    r = client.get(f"{API}/clicks", headers=normal_user_token_headers)
    assert r.status_code == 403


def test_backend_and_frontend_list_the_same_partners() -> None:
    source = PARTNERS_TS.read_text()
    assert set(re.findall(r'^    id: "([a-z0-9]+)",$', source, re.M)) == PARTNER_IDS
    categories = set(re.findall(r'^    category: "([a-z]+)",$', source, re.M))
    assert categories <= {"mortgage", "tax", "inspection"}


def test_calculator_values_match_the_frontend_type() -> None:
    source = PARTNERS_TS.read_text()
    for calculator in PARTNER_CALCULATORS:
        assert f'"{calculator}"' in source, calculator
