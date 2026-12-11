"""Migration a8c0e2g4i6k8: task_key for tasks of saved rental plans."""

from collections.abc import Generator

import pytest
from alembic import command
from alembic.config import Config
from sqlmodel import Session, select

from app.models.journey import JourneyStep, JourneyTask, JourneyType
from app.schemas.journey import QuestionnaireAnswers
from app.services.journey_service import generate_journey
from tests.utils.user import create_random_user

REVISION = "a8c0e2g4i6k8"
PREVIOUS = "z6b8d0f2h4j6"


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


def test_backfills_rental_template_tasks_only(db: Session, alembic_cfg: Config) -> None:
    user = create_random_user(db)
    journey = generate_journey(
        db, user.id, "Flat", QuestionnaireAnswers(journey_type=JourneyType.RENTAL)
    )
    expected = _keys(db, journey.id)
    assert len(expected) == 56
    assert all(expected.values())
    edited = db.exec(
        select(JourneyTask)
        .join(JourneyStep)
        .where(
            JourneyStep.journey_id == journey.id,
            JourneyTask.task_key == "copy_id",
        )
    ).one()
    edited.title = "Copy my passport"
    db.add(edited)
    db.commit()

    command.downgrade(alembic_cfg, PREVIOUS)
    assert not any(_keys(db, journey.id).values())

    command.upgrade(alembic_cfg, REVISION)
    # The downgrade also undid b9d1f3h5j7l9 (umlauts in the English titles);
    # redo it so the titles compare with today's template.
    command.upgrade(alembic_cfg, "b9d1f3h5j7l9")
    del expected["Prepare copy of ID/passport"]
    assert _keys(db, journey.id) == {**expected, "Copy my passport": None}
