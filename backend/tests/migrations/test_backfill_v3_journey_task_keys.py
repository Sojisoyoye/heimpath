"""Migration k5m7n9p1q3r5: task_key for tasks of saved v3 buying plans."""

from collections.abc import Generator

import pytest
from alembic import command
from alembic.config import Config
from sqlmodel import Session, select

from app.models.journey import JourneyStep, JourneyTask, PropertyType
from app.schemas.journey import QuestionnaireAnswers
from app.services.journey_service import generate_journey
from tests.utils.user import create_random_user

REVISION = "k5m7n9p1q3r5"
PREVIOUS = "a7c3e9f1b2d4"


@pytest.fixture
def alembic_cfg(monkeypatch: pytest.MonkeyPatch) -> Generator[Config, None, None]:
    # Later migrations (the pass ledger, #312) refuse to drop payment records
    # unless told to; this test database holds only test data.
    monkeypatch.setenv("ALLOW_PASS_LEDGER_DROP", "1")
    cfg = Config("alembic.ini")
    yield cfg
    command.upgrade(cfg, "head")


def _keys(db: Session, journey_id: object) -> dict[str, str | None]:
    db.expire_all()
    tasks = db.exec(
        select(JourneyTask)
        .join(JourneyStep)
        .where(JourneyStep.journey_id == journey_id)
    ).all()
    return {t.title: t.task_key for t in tasks}


def test_backfills_template_tasks_only(db: Session, alembic_cfg: Config) -> None:
    user = create_random_user(db)
    journey = generate_journey(
        db,
        user.id,
        "House",
        QuestionnaireAnswers(property_type=PropertyType.HOUSE, property_use="rent_out"),
    )
    expected = _keys(db, journey.id)
    assert expected["Shortlist properties on ImmoScout24 or Immowelt"] == (
        "shortlist_listings"
    )
    edited = db.exec(
        select(JourneyTask)
        .join(JourneyStep)
        .where(
            JourneyStep.journey_id == journey.id,
            JourneyTask.task_key == "send_offer",
        )
    ).one()
    edited.title = "Send my offer"
    db.add(edited)
    db.commit()

    command.downgrade(alembic_cfg, PREVIOUS)
    before = _keys(db, journey.id)
    assert {k for k in before.values() if k} == {"run_evaluation"}

    command.upgrade(alembic_cfg, REVISION)
    after = _keys(db, journey.id)
    del expected["Send a written offer (Kaufangebot)"]
    assert after == {**expected, "Send my offer": None}
