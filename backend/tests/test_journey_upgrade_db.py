"""Tests for moving v1/v2 buying journeys onto the v3 plan."""

import uuid
from datetime import datetime, timezone

import pytest
from sqlmodel import Session, select

from app.models.document import Document, DocumentStatus, DocumentType
from app.models.journey import (
    Journey,
    JourneyPhase,
    JourneyStep,
    JourneyTask,
    JourneyType,
    StepStatus,
)
from app.models.property_evaluation import PropertyEvaluation
from app.models.user import User
from app.schemas.journey import QuestionnaireAnswers
from app.services.journey_service import (
    CURRENT_BUYING_JOURNEY_VERSION,
    EVALUATION_TASK_KEY,
    generate_journey,
    get_journey,
    get_user_journeys,
    needs_v3_upgrade,
    upgrade_legacy_buying_journey,
)
from tests.utils.user import create_random_user

TARGET_DATE = datetime(2027, 3, 9, tzinfo=timezone.utc)


@pytest.fixture
def user(db: Session) -> User:
    return create_random_user(db)


def _answers(**overrides: object) -> QuestionnaireAnswers:
    data: dict[str, object] = {
        "property_type": "apartment",
        "property_location": "NI",
        "financing_type": "mortgage",
        "has_german_residency": False,
        "budget_euros": 200_000,
        "target_purchase_date": TARGET_DATE,
        "property_use": "live_in",
    }
    data.update(overrides)
    return QuestionnaireAnswers.model_validate(data)


def _legacy(
    db: Session, user: User, version: int, title: str = "My flat", **answers: object
) -> Journey:
    return generate_journey(
        session=db,
        user_id=user.id,
        title=title,
        answers=_answers(**answers),
        journey_version=version,
    )


def _steps(db: Session, journey_id: uuid.UUID) -> list[JourneyStep]:
    db.expire_all()
    return list(
        db.exec(
            select(JourneyStep)
            .where(JourneyStep.journey_id == journey_id)
            .order_by(JourneyStep.step_number)  # type: ignore[arg-type]
        ).all()
    )


def _tick(db: Session, journey_id: uuid.UUID, *prefixes: str) -> None:
    """Tick every legacy task whose title starts with one of the prefixes."""
    for step in _steps(db, journey_id):
        for task in step.tasks:
            if task.title.startswith(prefixes):
                task.is_completed = True
                task.completed_at = datetime(2026, 1, 5, tzinfo=timezone.utc)
                db.add(task)
    db.commit()


def _complete_step(db: Session, journey_id: uuid.UUID, content_key: str) -> None:
    for step in _steps(db, journey_id):
        if step.content_key == content_key:
            step.status = StepStatus.COMPLETED
            step.completed_at = datetime(2026, 1, 6, tzinfo=timezone.utc)
            db.add(step)
    db.commit()


def _task(step: JourneyStep, title_start: str) -> JourneyTask:
    return next(t for t in step.tasks if t.title.startswith(title_start))


def _by_key(steps: list[JourneyStep]) -> dict[str, JourneyStep]:
    return {s.content_key: s for s in steps}


@pytest.mark.parametrize("version", [1, 2])
def test_legacy_journey_without_progress_gets_fresh_v3_steps(
    db: Session, user: User, version: int
) -> None:
    journey = _legacy(db, user, version)
    assert len(_steps(db, journey.id)) > 7
    created_at = journey.created_at
    started_at = journey.started_at

    assert upgrade_legacy_buying_journey(db, journey.id) is True

    db.refresh(journey)
    steps = _steps(db, journey.id)
    assert journey.journey_version == CURRENT_BUYING_JOURNEY_VERSION
    assert [s.title for s in steps] == [
        "Know your total cost",
        "Get your financing ready",
        "Find and evaluate an apartment",
        "Check the paperwork and make an offer",
        "Review the contract and sign at the notary",
        "Pay the tax and the purchase price",
        "Get the keys and register",
    ]
    assert all(len(s.tasks) <= 3 for s in steps)
    assert all(s.status == StepStatus.NOT_STARTED for s in steps)
    assert not any(t.is_completed for s in steps for t in s.tasks)
    assert journey.current_step_number == 1
    assert journey.current_phase == JourneyPhase.RESEARCH
    # The journey row itself is left alone.
    assert journey.title == "My flat"
    assert journey.property_location == "NI"
    assert journey.budget_euros == 200_000
    assert journey.target_purchase_date == TARGET_DATE
    assert journey.created_at == created_at
    assert journey.started_at == started_at
    # Total-cost personalisation is reused.
    total = steps[0]
    assert total.estimated_costs and "total_estimated" in total.estimated_costs
    assert "Niedersachsen" in (total.tasks[0].description or "")


@pytest.mark.parametrize("version", [1, 2])
def test_legacy_progress_carries_over_where_it_maps(
    db: Session, user: User, version: int
) -> None:
    journey = _legacy(db, user, version)
    _tick(
        db,
        journey.id,
        "Calculate Grunderwerbsteuer",
        "Receive Finanzierungsbestätigung",
        "Gather salary statements",  # SCHUFA not ticked: the v3 task stays open
        "Run evaluation calculator",
        "Submit written offer",
        "Research local notaries",  # no v3 equivalent
    )

    upgrade_legacy_buying_journey(db, journey.id)

    db.refresh(journey)
    steps = _by_key(_steps(db, journey.id))
    total = steps["total_cost"]
    assert _task(total, "Calculate your total buying cost").is_completed
    assert not _task(total, "Set aside savings").is_completed
    assert total.status == StepStatus.COMPLETED
    assert total.completed_at == datetime(2026, 1, 5, tzinfo=timezone.utc)

    financing = steps["financing_ready"]
    assert _task(financing, "Get a written financing confirmation").is_completed
    assert not _task(financing, "Gather payslips").is_completed
    assert financing.status == StepStatus.COMPLETED

    evaluate = steps["find_and_evaluate"]
    assert _task(evaluate, "Evaluate your favourite apartment").is_completed
    assert evaluate.status == StepStatus.COMPLETED

    offer = steps["paperwork_and_offer"]
    assert _task(offer, "Send a written offer").is_completed
    assert offer.status == StepStatus.IN_PROGRESS

    assert steps["notary_contract"].status == StepStatus.NOT_STARTED
    assert journey.current_step_number == offer.step_number
    assert journey.current_phase == JourneyPhase.BUYING


def test_completed_legacy_step_completes_the_v3_step(db: Session, user: User) -> None:
    journey = _legacy(db, user, 1)
    _complete_step(db, journey.id, "due_diligence")
    _complete_step(db, journey.id, "make_offer")
    _complete_step(db, journey.id, "payment")  # transfer_tax still open

    upgrade_legacy_buying_journey(db, journey.id)

    steps = _by_key(_steps(db, journey.id))
    offer = steps["paperwork_and_offer"]
    assert offer.status == StepStatus.COMPLETED
    assert all(t.is_completed for t in offer.tasks if t.is_required)
    assert steps["payment_transfer"].status == StepStatus.NOT_STARTED
    # The original completion date is kept, not the upgrade date.
    assert offer.completed_at == datetime(2026, 1, 6, tzinfo=timezone.utc)


def test_out_of_range_legacy_budget_still_upgrades(db: Session, user: User) -> None:
    """Rows from before the budget cap must not block the upgrade."""
    journey = _legacy(db, user, 2)
    journey.budget_euros = 1_500_000_000
    journey.property_goals = {
        **(journey.property_goals or {}),
        "budget_min_euros": -5,
    }
    db.add(journey)
    db.commit()

    assert upgrade_legacy_buying_journey(db, journey.id) is True

    db.refresh(journey)
    assert journey.journey_version == CURRENT_BUYING_JOURNEY_VERSION
    assert len(_steps(db, journey.id)) == 7


def test_finished_legacy_journey_stays_finished(db: Session, user: User) -> None:
    journey = _legacy(db, user, 2)
    journey.completed_at = datetime(2026, 6, 1, tzinfo=timezone.utc)
    db.add(journey)
    db.commit()

    upgrade_legacy_buying_journey(db, journey.id)

    db.refresh(journey)
    steps = _steps(db, journey.id)
    assert all(s.status == StepStatus.COMPLETED for s in steps)
    assert journey.completed_at == datetime(2026, 6, 1, tzinfo=timezone.utc)
    assert journey.current_step_number == 7


def test_cash_buyer_gets_the_funds_step(db: Session, user: User) -> None:
    journey = _legacy(db, user, 1, financing_type="cash")
    _tick(db, journey.id, "Request a proof of funds letter")

    upgrade_legacy_buying_journey(db, journey.id)

    steps = _by_key(_steps(db, journey.id))
    assert "financing_ready" not in steps
    assert steps["funds_ready"].status == StepStatus.COMPLETED


def test_house_journey_uses_property_wording(db: Session, user: User) -> None:
    journey = _legacy(db, user, 2, property_type="house")
    _tick(db, journey.id, "Run evaluation calculator")

    upgrade_legacy_buying_journey(db, journey.id)

    evaluate = _by_key(_steps(db, journey.id))["find_and_evaluate"]
    assert evaluate.title == "Find and evaluate a property"
    assert _task(evaluate, "Evaluate your favourite property").is_completed


def test_linked_evaluation_and_documents_are_repointed(db: Session, user: User) -> None:
    journey = _legacy(db, user, 1)
    legacy = _by_key(_steps(db, journey.id))
    evaluation = PropertyEvaluation(
        user_id=user.id,
        journey_step_id=legacy["property_evaluation"].id,
        name="Flat in Hannover",
        purchase_price=200_000.0,
        square_meters=60.0,
        inputs={},
        cashflow_after_tax=-50.0,
        gross_rental_yield=4.0,
        return_on_equity=2.0,
        is_positive_cashflow=False,
        results={},
    )
    contract_doc = _document(user, legacy["review_contract"].id)
    notary_doc = _document(user, legacy["choose_notary"].id)
    db.add_all([evaluation, contract_doc, notary_doc])
    db.commit()
    other_journey = _legacy(db, user, 1, title="Other")
    other_doc = _document(user, _steps(db, other_journey.id)[0].id)
    db.add(other_doc)
    db.commit()
    legacy_ids = {s.id for s in legacy.values()}

    upgrade_legacy_buying_journey(db, journey.id)

    db.expire_all()
    steps = _by_key(_steps(db, journey.id))
    evaluate = steps["find_and_evaluate"]
    assert db.get(PropertyEvaluation, evaluation.id).journey_step_id == evaluate.id
    evaluate_task = next(t for t in evaluate.tasks if t.task_key == EVALUATION_TASK_KEY)
    assert evaluate_task.is_completed
    assert evaluate.status == StepStatus.COMPLETED
    assert db.get(Document, contract_doc.id).journey_step_id == (
        steps["notary_contract"].id
    )
    assert db.get(Document, notary_doc.id).journey_step_id == (
        steps["notary_contract"].id
    )
    # Documents of other journeys are untouched; legacy rows are gone.
    assert db.get(Document, other_doc.id).journey_step_id == (
        _steps(db, other_journey.id)[0].id
    )
    assert all(db.get(JourneyStep, step_id) is None for step_id in legacy_ids)
    assert (
        db.exec(
            select(JourneyTask).where(JourneyTask.step_id.in_(legacy_ids))  # type: ignore[union-attr]
        ).first()
        is None
    )
    for row in (evaluation, contract_doc, notary_doc, other_doc):
        db.delete(db.get(type(row), row.id))
    db.commit()


def _document(user: User, step_id: uuid.UUID) -> Document:
    return Document(
        user_id=user.id,
        journey_step_id=step_id,
        original_filename="kaufvertrag.pdf",
        stored_filename=f"{uuid.uuid4().hex}.pdf",
        file_path="/tmp/kaufvertrag.pdf",
        file_size_bytes=1024,
        page_count=2,
        document_type=DocumentType.KAUFVERTRAG.value,
        status=DocumentStatus.COMPLETED.value,
    )


def test_rental_journey_is_left_alone(db: Session, user: User) -> None:
    journey = generate_journey(
        session=db,
        user_id=user.id,
        title="Flat to rent",
        answers=QuestionnaireAnswers(
            journey_type=JourneyType.RENTAL,
            property_location="BE",
            budget_euros=1400,
        ),
    )
    # Rental journeys keep the column default of 1.
    assert journey.journey_version == 1
    before = [(s.id, s.title) for s in _steps(db, journey.id)]
    assert not needs_v3_upgrade(journey)

    assert upgrade_legacy_buying_journey(db, journey.id) is False
    fetched = get_journey(db, journey.id, user.id)

    assert fetched.journey_version == 1
    assert [(s.id, s.title) for s in _steps(db, journey.id)] == before


def test_v3_and_deleted_journeys_are_left_alone(db: Session, user: User) -> None:
    current = _legacy(db, user, 3)
    deleted = _legacy(db, user, 2)
    deleted.is_active = False
    db.add(deleted)
    db.commit()
    current_ids = [s.id for s in _steps(db, current.id)]
    deleted_ids = [s.id for s in _steps(db, deleted.id)]

    assert upgrade_legacy_buying_journey(db, current.id) is False
    assert upgrade_legacy_buying_journey(db, deleted.id) is False

    assert [s.id for s in _steps(db, current.id)] == current_ids
    assert [s.id for s in _steps(db, deleted.id)] == deleted_ids


def test_running_twice_is_a_no_op(db: Session, user: User) -> None:
    journey = _legacy(db, user, 2)
    _tick(db, journey.id, "Calculate Grunderwerbsteuer")
    assert upgrade_legacy_buying_journey(db, journey.id) is True
    first = [
        (s.id, s.status, [(t.id, t.is_completed) for t in s.tasks])
        for s in _steps(db, journey.id)
    ]

    assert upgrade_legacy_buying_journey(db, journey.id) is False
    get_journey(db, journey.id, user.id)
    get_user_journeys(db, user.id)

    second = [
        (s.id, s.status, [(t.id, t.is_completed) for t in s.tasks])
        for s in _steps(db, journey.id)
    ]
    assert second == first


def test_opening_a_legacy_journey_upgrades_it(db: Session, user: User) -> None:
    journey = _legacy(db, user, 1)

    fetched = get_journey(db, journey.id, user.id)

    assert fetched.journey_version == CURRENT_BUYING_JOURNEY_VERSION
    assert len(fetched.steps) == 7
    assert fetched.steps[0].title == "Know your total cost"


def test_listing_journeys_upgrades_legacy_ones(db: Session, user: User) -> None:
    v1 = _legacy(db, user, 1, title="One")
    v2 = _legacy(db, user, 2, title="Two")

    journeys = {j.id: j for j in get_user_journeys(db, user.id)}

    for journey_id in (v1.id, v2.id):
        assert journeys[journey_id].journey_version == CURRENT_BUYING_JOURNEY_VERSION
        assert len(journeys[journey_id].steps) == 7


def test_failed_upgrade_keeps_the_legacy_journey_readable(
    db: Session, user: User, monkeypatch: pytest.MonkeyPatch
) -> None:
    journey = _legacy(db, user, 2)
    before = [s.id for s in _steps(db, journey.id)]

    def boom(*_args: object, **_kwargs: object) -> list[JourneyStep]:
        raise RuntimeError("template error")

    monkeypatch.setattr("app.services.journey_service._add_steps", boom)

    fetched = get_journey(db, journey.id, user.id)

    assert fetched.journey_version == 2
    assert [s.id for s in _steps(db, journey.id)] == before
