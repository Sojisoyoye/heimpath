"""Migration c4a1e5d2b7f3: clear auto-created share links of saved calculations."""

import secrets
from collections.abc import Callable, Generator

import pytest
from alembic import command
from alembic.config import Config
from sqlmodel import Session

from app.core.db import engine
from app.schemas.calculator import HiddenCostCalculationCreate
from app.schemas.financing import FinancingAssessmentCreate
from app.schemas.ownership_comparison import OwnershipComparisonRequest
from app.schemas.property_evaluation import PropertyEvaluationCreate
from app.schemas.roi import ROICalculationCreate
from app.services import (
    calculator_service,
    financing_service,
    ownership_comparison_service,
    property_evaluation_service,
    roi_service,
    share_link_service,
)
from tests.utils.user import create_random_user

REVISION = "c4a1e5d2b7f3"
PREVIOUS = "u1a2b3c4d5e6"


@pytest.fixture
def alembic_cfg(monkeypatch: pytest.MonkeyPatch) -> Generator[Config, None, None]:
    # Later migrations (the pass ledger, #312) refuse to drop payment records
    # unless told to; this test database holds only test data.
    monkeypatch.setenv("ALLOW_PASS_LEDGER_DROP", "1")
    cfg = Config("alembic.ini")
    yield cfg
    # Leave the test database at head for the rest of the suite
    command.upgrade(cfg, "head")
    engine.dispose()


def _shared_records(db: Session) -> list[object]:
    """One shared record per affected table (the pre-opt-in state)."""
    user = create_random_user(db)
    records: list[object] = [
        calculator_service.save_calculation(
            db,
            user.id,
            HiddenCostCalculationCreate(
                property_price=300_000,
                state_code="BY",
                property_type="apartment",
            ),
        ),
        financing_service.save_assessment(
            db,
            user.id,
            FinancingAssessmentCreate(
                employment_status="permanent",
                employment_years=2,
                monthly_net_income=3500,
                monthly_debt=0,
                available_down_payment=50_000,
                schufa_rating="good",
                residency_status="eu_citizen",
            ),
        ),
        ownership_comparison_service.save_comparison(
            db,
            user.id,
            OwnershipComparisonRequest(
                num_properties=1,
                annual_rental_income=12_000,
                personal_marginal_tax_rate=30,
                annual_appreciation=2,
                holding_period=10,
                total_property_value=250_000,
            ),
        ),
        property_evaluation_service.save_evaluation(
            db,
            user.id,
            PropertyEvaluationCreate(
                inputs={
                    "property_info": {"square_meters": 60.0, "purchase_price": 300_000},
                    "rent": {"rent_per_sqm": 12.0},
                    "operating_costs": {},
                    "financing": {"loan_percent": 80.0},
                }
            ),
        ),
        roi_service.save_calculation(
            db,
            user.id,
            ROICalculationCreate(
                purchase_price=200_000,
                down_payment=50_000,
                monthly_rent=1_000,
                monthly_expenses=200,
                annual_appreciation=2,
                vacancy_rate=5,
                mortgage_rate=4,
                mortgage_term=25,
            ),
        ),
    ]
    for record in records:
        share_link_service.enable_share(db, record)  # type: ignore[arg-type]
        # Links of that era were 12 characters; downgrading past 3f688d9d5981
        # clears longer (current) ids, which the old columns cannot hold.
        record.share_id = secrets.token_urlsafe(9)  # type: ignore[attr-defined]
        db.add(record)
    db.commit()
    return records


def _share_ids(db: Session, records: list[object]) -> list[str | None]:
    for record in records:
        db.refresh(record)
    ids = [record.share_id for record in records]  # type: ignore[attr-defined]
    # End the read transaction: a later migration alters these tables and
    # would wait forever on the lock this session holds.
    db.commit()
    return ids


def _migrate(step: Callable[[Config, str], None], cfg: Config, revision: str) -> None:
    step(cfg, revision)
    # 3f688d9d5981 changes the share_id column types; pooled connections keep
    # prepared plans for the old types, which Postgres then refuses to run.
    engine.dispose()


def test_upgrade_clears_share_ids_and_downgrade_is_a_noop(
    db: Session, alembic_cfg: Config
) -> None:
    records = _shared_records(db)
    assert all(_share_ids(db, records))

    _migrate(command.downgrade, alembic_cfg, PREVIOUS)
    # Downgrade changes no data (and must not fail)
    assert all(_share_ids(db, records))

    _migrate(command.upgrade, alembic_cfg, REVISION)
    assert _share_ids(db, records) == [None] * len(records)

    # Downgrading again keeps the links revoked; upgrading again is safe
    _migrate(command.downgrade, alembic_cfg, PREVIOUS)
    assert _share_ids(db, records) == [None] * len(records)
    _migrate(command.upgrade, alembic_cfg, "head")
    assert _share_ids(db, records) == [None] * len(records)
