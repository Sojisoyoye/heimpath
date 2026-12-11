"""Migration b9d1f3h5j7l9: umlauts in the English text of saved rental plans."""

from collections.abc import Generator

import pytest
from alembic import command
from alembic.config import Config
from sqlmodel import Session, select

from app.models.journey import JourneyStep, JourneyTask, JourneyType
from app.schemas.journey import QuestionnaireAnswers
from app.services.journey_service import generate_journey
from tests.utils.user import create_random_user

REVISION = "b9d1f3h5j7l9"
PREVIOUS = "a8c0e2g4i6k8"

NEW_TITLE = "Register at Bürgeramt (Anmeldung) within 14 days of moving in"
OLD_TITLE = "Register at Burgeramt (Anmeldung) within 14 days of moving in"
EDITED = "Check Schonheitsreparaturen with my lawyer"


@pytest.fixture
def alembic_cfg(monkeypatch: pytest.MonkeyPatch) -> Generator[Config, None, None]:
    # Later migrations (the pass ledger, #312) refuse to drop payment records
    # unless told to; this test database holds only test data.
    monkeypatch.setenv("ALLOW_PASS_LEDGER_DROP", "1")
    cfg = Config("alembic.ini")
    yield cfg
    command.upgrade(cfg, "head")


def _task(db: Session, journey_id: object, key: str) -> JourneyTask:
    return db.exec(
        select(JourneyTask)
        .join(JourneyStep)
        .where(JourneyStep.journey_id == journey_id, JourneyTask.task_key == key)
    ).one()


def _step(db: Session, journey_id: object, content_key: str) -> JourneyStep:
    return db.exec(
        select(JourneyStep).where(
            JourneyStep.journey_id == journey_id,
            JourneyStep.content_key == content_key,
        )
    ).one()


def test_respells_template_text_only(db: Session, alembic_cfg: Config) -> None:
    user = create_random_user(db)
    journey = generate_journey(
        db, user.id, "Flat", QuestionnaireAnswers(journey_type=JourneyType.RENTAL)
    )
    assert _task(db, journey.id, "register_address").title == NEW_TITLE
    edited = _task(db, journey.id, "check_schoenheitsreparaturen")
    edited.title = EDITED
    db.add(edited)
    db.commit()

    # Downgrading puts back the old spelling: what saved plans hold today.
    command.downgrade(alembic_cfg, PREVIOUS)
    db.expire_all()
    assert _task(db, journey.id, "register_address").title == OLD_TITLE
    assert _step(db, journey.id, "rental_handover").title == (
        "Complete Wohnungsubergabe"
    )
    assert _step(db, journey.id, "rental_contract_review").related_laws == [
        "BGB §535-548 (Mietvertrag)",
        "BGB §573-574c (Kundigung)",
    ]

    command.upgrade(alembic_cfg, REVISION)
    db.expire_all()
    assert _task(db, journey.id, "register_address").title == NEW_TITLE
    assert _task(db, journey.id, "check_schoenheitsreparaturen").title == EDITED
    handover = _step(db, journey.id, "rental_handover")
    assert handover.title == "Complete Wohnungsübergabe"
    assert handover.description is not None
    assert handover.description.endswith("in the Übergabeprotokoll.")
    assert _step(db, journey.id, "rental_contract_review").related_laws == [
        "BGB §535-548 (Mietvertrag)",
        "BGB §573-574c (Kündigung)",
    ]
