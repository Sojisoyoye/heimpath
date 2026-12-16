"""Migration y5a7c9e1g3i5: journey steps cite the GModG, not the GEG or EnEV."""

import uuid
from collections.abc import Generator

import pytest
from alembic import command
from alembic.config import Config
from sqlmodel import Session

from app.models.journey import Journey, JourneyPhase, JourneyStep, JourneyType
from tests.utils.user import create_random_user

REVISION = "y5a7c9e1g3i5"
PREVIOUS = "x4z6b8d0f2h4"
GBO = "GBO (Grundbuchordnung)"
GEG = "GEG (Gebäudeenergiegesetz)"
ENEV = "EnEV (Energieeinsparverordnung)"
GMODG = "GModG (Gebäudemodernisierungsgesetz)"
OTHER = "BGB §433-453 (Kaufvertrag)"


@pytest.fixture
def alembic_cfg(monkeypatch: pytest.MonkeyPatch) -> Generator[Config, None, None]:
    # Later migrations (the pass ledger, #312) refuse to drop payment records
    # unless told to; this test database holds only test data.
    monkeypatch.setenv("ALLOW_PASS_LEDGER_DROP", "1")
    cfg = Config("alembic.ini")
    yield cfg
    command.upgrade(cfg, "head")


def _steps(
    db: Session, user_id: uuid.UUID, laws: list[list[str] | None]
) -> list[JourneyStep]:
    journey = Journey(
        user_id=user_id,
        journey_type=JourneyType.BUYING,
        current_phase=JourneyPhase.RESEARCH,
    )
    db.add(journey)
    db.flush()
    steps = [
        JourneyStep(
            journey_id=journey.id,
            step_number=number,
            phase=JourneyPhase.RESEARCH,
            title=f"Step {number}",
            related_laws=related,
        )
        for number, related in enumerate(laws, start=1)
    ]
    db.add_all(steps)
    db.commit()
    return steps


def _laws(db: Session, steps: list[JourneyStep]) -> list[list[str] | None]:
    db.expire_all()
    return [db.get(JourneyStep, step.id).related_laws for step in steps]  # type: ignore[union-attr]


def test_replaces_old_energy_law_labels(db: Session, alembic_cfg: Config) -> None:
    # The user row is written at head (the ORM model has newer user columns);
    # keep only its id, so nothing reloads it at the old revision.
    user_id = create_random_user(db).id
    db.commit()  # release the read lock before the schema change
    command.downgrade(alembic_cfg, PREVIOUS)
    steps = _steps(db, user_id, [[GBO, GEG], [ENEV, GBO], [OTHER], None])

    command.upgrade(alembic_cfg, REVISION)

    assert _laws(db, steps) == [[GBO, GMODG], [GMODG, GBO], [OTHER], None]


def test_downgrade_restores_the_geg_label(db: Session, alembic_cfg: Config) -> None:
    user_id = create_random_user(db).id
    db.commit()  # release the read lock before the schema change
    command.downgrade(alembic_cfg, PREVIOUS)
    steps = _steps(db, user_id, [[GBO, GEG], [OTHER]])
    command.upgrade(alembic_cfg, REVISION)

    command.downgrade(alembic_cfg, PREVIOUS)

    assert _laws(db, steps) == [[GBO, GEG], [OTHER]]
