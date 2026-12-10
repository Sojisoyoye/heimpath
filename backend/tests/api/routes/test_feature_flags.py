"""Tests for MVP feature flags (sections hidden at launch)."""

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session

from app.api.feature_flags import is_feature_enabled, require_feature
from app.core.config import settings
from tests.utils.user import set_test_pass


@pytest.fixture(scope="module", autouse=True)
def _normal_user_has_pass(db: Session, normal_user_token_headers: dict):  # noqa: ARG001
    """Journeys and viewings are pass features (#312)."""
    set_test_pass(db, settings.EMAIL_TEST_USER, active=True)
    yield
    set_test_pass(db, settings.EMAIL_TEST_USER, active=False)


API = settings.API_V1_STR


@pytest.mark.parametrize(
    ("flag", "path"),
    [
        ("FEATURE_DOCUMENTS_ENABLED", "/documents/"),
        ("FEATURE_CONTRACT_EXPLAINER_ENABLED", "/contracts/"),
        ("FEATURE_PROFESSIONALS_ENABLED", "/professionals/"),
    ],
)
def test_hidden_router_returns_404_when_disabled(
    client: TestClient,
    normal_user_token_headers: dict[str, str],
    monkeypatch: pytest.MonkeyPatch,
    flag: str,
    path: str,
) -> None:
    monkeypatch.setattr(settings, flag, False)
    r = client.get(f"{API}{path}", headers=normal_user_token_headers)
    assert r.status_code == 404
    assert r.json()["detail"] == "This feature is not available yet."


@pytest.mark.parametrize("path", ["/documents/", "/contracts/", "/professionals/"])
def test_hidden_router_reachable_when_enabled(
    client: TestClient,
    normal_user_token_headers: dict[str, str],
    path: str,
) -> None:
    r = client.get(f"{API}{path}", headers=normal_user_token_headers)
    assert r.status_code != 404


def _questionnaire(journey_type: str) -> dict:
    base: dict = {
        "journey_type": journey_type,
        "property_location": "BE",
        "is_first_time_buyer": True,
        "has_german_residency": True,
        "budget_euros": 1200 if journey_type == "rental" else 300000,
    }
    if journey_type == "buying":
        base |= {"property_type": "apartment", "financing_type": "mortgage"}
    return {"title": "Flag test", "questionnaire": base}


def test_rental_journey_creation_blocked_when_disabled(
    client: TestClient,
    normal_user_token_headers: dict[str, str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "FEATURE_RENTAL_JOURNEY_ENABLED", False)
    r = client.post(
        f"{API}/journeys/",
        headers=normal_user_token_headers,
        json=_questionnaire("rental"),
    )
    assert r.status_code == 404


def test_buying_journey_creation_unaffected_when_rental_disabled(
    client: TestClient,
    normal_user_token_headers: dict[str, str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "FEATURE_RENTAL_JOURNEY_ENABLED", False)
    r = client.post(
        f"{API}/journeys/",
        headers=normal_user_token_headers,
        json=_questionnaire("buying"),
    )
    assert r.status_code == 201


def test_is_feature_enabled_reads_settings(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "FEATURE_DOCUMENTS_ENABLED", False)
    assert is_feature_enabled("documents") is False
    monkeypatch.setattr(settings, "FEATURE_DOCUMENTS_ENABLED", True)
    assert is_feature_enabled("documents") is True


def test_require_feature_rejects_unknown_flag() -> None:
    with pytest.raises(ValueError):
        require_feature("does_not_exist")
