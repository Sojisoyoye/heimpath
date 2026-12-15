"""Tests for /subscriptions/passes Cache-Control and service query caps (audit v4)."""

import uuid
from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from app.core.config import settings
from app.services import portfolio_service, property_evaluation_service


def _limit_value(stmt: object) -> int | None:
    clause = getattr(stmt, "_limit_clause", None)
    if clause is None:
        return None
    return getattr(clause, "value", None)


def test_list_passes_sets_public_cache_control(client: TestClient) -> None:
    response = client.get(f"{settings.API_V1_STR}/subscriptions/passes")

    assert response.status_code == 200
    assert response.headers["Cache-Control"] == "public, max-age=60"


def test_portfolio_summary_applies_query_limits() -> None:
    session = MagicMock()
    session.exec.return_value.all.return_value = []

    portfolio_service.calculate_portfolio_summary(session, uuid.uuid4())

    assert session.exec.call_count == 2
    props_stmt = session.exec.call_args_list[0].args[0]
    txns_stmt = session.exec.call_args_list[1].args[0]
    assert _limit_value(props_stmt) == portfolio_service.MAX_PORTFOLIO_PROPERTIES
    assert _limit_value(txns_stmt) == portfolio_service.MAX_PORTFOLIO_TRANSACTIONS


def test_portfolio_list_properties_applies_limit() -> None:
    session = MagicMock()
    session.exec.return_value.all.return_value = []

    portfolio_service.list_user_properties(session, uuid.uuid4(), limit=25)

    stmt = session.exec.call_args.args[0]
    assert _limit_value(stmt) == 25


def test_portfolio_list_transactions_applies_limit() -> None:
    user_id = uuid.uuid4()
    session = MagicMock()
    session.get.return_value = MagicMock(user_id=user_id)
    session.exec.return_value.all.return_value = []

    portfolio_service.list_transactions(session, uuid.uuid4(), user_id, limit=50)

    txn_stmt = session.exec.call_args.args[0]
    assert _limit_value(txn_stmt) == 50


def test_portfolio_cost_summary_applies_limit() -> None:
    user_id = uuid.uuid4()
    session = MagicMock()
    session.get.return_value = MagicMock(user_id=user_id)
    session.exec.return_value.all.return_value = []

    portfolio_service.calculate_cost_summary(session, uuid.uuid4(), user_id)

    stmt = session.exec.call_args.args[0]
    assert _limit_value(stmt) == portfolio_service.MAX_PORTFOLIO_TRANSACTIONS


def test_portfolio_anlage_v_summary_applies_limit() -> None:
    user_id = uuid.uuid4()
    prop = MagicMock(
        user_id=user_id,
        purchase_price=300000.0,
        building_year=2000,
        land_share=20.0,
    )
    session = MagicMock()
    session.get.return_value = prop
    session.exec.return_value.all.return_value = []

    portfolio_service.calculate_anlage_v_summary(session, uuid.uuid4(), user_id, 2025)

    stmt = session.exec.call_args.args[0]
    assert _limit_value(stmt) == portfolio_service.MAX_PORTFOLIO_TRANSACTIONS


def test_portfolio_monthly_performance_applies_limit() -> None:
    session = MagicMock()
    session.exec.return_value.all.return_value = []

    portfolio_service.calculate_monthly_performance(session, uuid.uuid4())

    stmt = session.exec.call_args.args[0]
    assert _limit_value(stmt) == portfolio_service.MAX_PORTFOLIO_TRANSACTIONS


def test_property_evaluation_list_user_evaluations_applies_limit() -> None:
    session = MagicMock()
    session.exec.return_value.all.return_value = []

    property_evaluation_service.list_user_evaluations(session, uuid.uuid4())

    stmt = session.exec.call_args.args[0]
    assert _limit_value(stmt) == property_evaluation_service.MAX_USER_EVALUATIONS


def test_property_evaluation_list_step_evaluations_applies_custom_limit() -> None:
    session = MagicMock()
    session.exec.return_value.all.return_value = []

    property_evaluation_service.list_step_evaluations(
        session, uuid.uuid4(), uuid.uuid4(), limit=10
    )

    stmt = session.exec.call_args.args[0]
    assert _limit_value(stmt) == 10
