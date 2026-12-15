"""Property evaluation calculator service.

Handles evaluation calculations, CRUD operations for saved evaluations,
and auto-completion of journey tasks.
"""

import dataclasses
import logging
import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlmodel import Session, func, select

from app.models.journey import Journey, JourneyStep, JourneyTask
from app.models.property_evaluation import PropertyEvaluation
from app.schemas.property_evaluation import (
    PropertyEvaluationCalculateRequest,
    PropertyEvaluationCreate,
)
from app.services import journey_service
from app.services.property_evaluation_calculator import (
    EvaluationInputs,
    EvaluationResult,
    calculate,
)
from app.services.property_red_flags import compute_red_flags
from app.services.share_link_service import shared_not_found

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Calculation
# ---------------------------------------------------------------------------


def _inputs_from_dict(inputs: dict) -> EvaluationInputs:
    """Convert nested frontend dict to flat EvaluationInputs.

    Handles the nested format with property_info, rent, operating_costs,
    financing sub-dicts and percent-scale values -> decimal-scale rates.
    """
    property_info = inputs.get("property_info", {})
    rent = inputs.get("rent", {})
    operating_costs = inputs.get("operating_costs", {})
    financing = inputs.get("financing", {})

    return EvaluationInputs(
        address=property_info.get("address", ""),
        square_meters=property_info.get("square_meters", 0),
        purchase_price=property_info.get("purchase_price", 0),
        rent_per_m2=rent.get("rent_per_sqm", 0),
        parking_space_rent=rent.get("parking_rent", 0),
        broker_fee_rate=property_info.get("broker_fee_percent", 0) / 100,
        notary_fee_rate=property_info.get("notary_fee_percent", 0) / 100,
        land_registry_fee_rate=property_info.get("land_registry_fee_percent", 0) / 100,
        property_transfer_tax_rate=property_info.get("transfer_tax_percent", 0) / 100,
        base_allocable_costs=operating_costs.get("hausgeld_allocable", 0),
        property_tax_monthly=operating_costs.get("property_tax_monthly", 0),
        base_non_allocable_costs=operating_costs.get("hausgeld_non_allocable", 0),
        reserves_monthly=operating_costs.get("reserves_portion", 0),
        building_share_pct=rent.get("building_share_percent", 70) / 100,
        afa_rate=rent.get("depreciation_rate_percent", 2) / 100,
        loan_pct_of_purchase=financing.get("loan_percent", 100) / 100,
        interest_rate=financing.get("interest_rate_percent", 4) / 100,
        initial_repayment_rate=financing.get("repayment_rate_percent", 2) / 100,
        personal_taxable_income=rent.get("personal_taxable_income", 0),
        personal_marginal_tax_rate=rent.get("marginal_tax_rate_percent", 42) / 100,
        cost_increase_pa=rent.get("cost_increase_percent", 2) / 100,
        rent_increase_pa=rent.get("rent_increase_percent", 2) / 100,
        value_increase_pa=rent.get("value_increase_percent", 1.5) / 100,
        interest_on_equity_pa=rent.get("equity_interest_percent", 5) / 100,
        renovation_year=rent.get("renovation_year", 0),
        renovation_cost=rent.get("renovation_cost", 0),
        start_year=rent.get("start_year", 2025),
        analysis_years=rent.get("analysis_years", 11),
    )


def _result_to_dict(result: EvaluationResult) -> dict:
    """Convert EvaluationResult dataclass to a plain dict."""
    return dataclasses.asdict(result)


def calculate_results(inputs: dict) -> dict:
    """Compute property evaluation results from a nested frontend dict.

    Args:
        inputs: PropertyEvaluationState dict with propertyInfo, rent,
                operatingCosts, financing sub-objects.

    Returns:
        EvaluationResult as a dict.

    Raises:
        HTTPException: If required inputs are missing or invalid.
    """
    property_info = inputs.get("property_info", {})
    purchase_price = property_info.get("purchase_price", 0)
    square_meters = property_info.get("square_meters", 0)

    if purchase_price <= 0 or square_meters <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="purchase_price and square_meters must be positive",
        )

    eval_inputs = _inputs_from_dict(inputs)
    result = calculate(eval_inputs)
    result.red_flags = compute_red_flags(
        eval_inputs, result, property_info.get("state_code")
    )
    return _result_to_dict(result)


def _request_to_nested_dict(request: PropertyEvaluationCalculateRequest) -> dict:
    """Map the flat /calculate request to the nested dict format expected by _inputs_from_dict."""
    return {
        "property_info": {
            "address": request.address,
            "square_meters": request.square_meters,
            "purchase_price": request.purchase_price,
            "broker_fee_percent": request.broker_fee_percent,
            "notary_fee_percent": request.notary_fee_percent,
            "land_registry_fee_percent": request.land_registry_fee_percent,
            "transfer_tax_percent": request.property_transfer_tax_percent,
            "state_code": request.state_code,
        },
        "rent": {
            "rent_per_sqm": request.rent_per_m2,
            "parking_rent": request.parking_space_rent,
            "building_share_percent": request.building_share_percent,
            "depreciation_rate_percent": request.afa_rate_percent,
            "personal_taxable_income": request.personal_taxable_income,
            "marginal_tax_rate_percent": request.marginal_tax_rate_percent,
            "cost_increase_percent": request.cost_increase_percent,
            "rent_increase_percent": request.rent_increase_percent,
            "value_increase_percent": request.value_increase_percent,
            "equity_interest_percent": request.equity_interest_percent,
            "renovation_year": request.renovation_year,
            "renovation_cost": request.renovation_cost,
            "start_year": request.start_year,
            "analysis_years": request.analysis_years,
        },
        "operating_costs": {
            "hausgeld_allocable": request.base_allocable_costs,
            "property_tax_monthly": request.property_tax_monthly,
            "hausgeld_non_allocable": request.base_non_allocable_costs,
            "reserves_portion": request.reserves_monthly,
        },
        "financing": {
            "loan_percent": request.loan_percent,
            "interest_rate_percent": request.interest_rate_percent,
            "repayment_rate_percent": request.initial_repayment_rate_percent,
        },
    }


def calculate_from_request(
    request: PropertyEvaluationCalculateRequest,
) -> EvaluationResult:
    """Typed calculation path for the /calculate endpoint.

    Converts percent-scale request fields to decimal-scale rates,
    runs the full calculation, and returns the typed result.
    """
    eval_inputs = _inputs_from_dict(_request_to_nested_dict(request))
    result = calculate(eval_inputs)
    result.red_flags = compute_red_flags(eval_inputs, result, request.state_code)
    return result


# ---------------------------------------------------------------------------
# Auto-complete journey task
# ---------------------------------------------------------------------------


LEGACY_EVALUATION_TASK_TITLE = "Run evaluation calculator"


def _ensure_step_owned(
    session: Session,
    user_id: uuid.UUID,
    journey_step_id: uuid.UUID,
) -> None:
    """Raise 404 unless the journey step belongs to one of the user's journeys."""
    statement = (
        select(JourneyStep.id)
        .join(Journey, JourneyStep.journey_id == Journey.id)
        .where(JourneyStep.id == journey_step_id, Journey.user_id == user_id)
    )
    if session.exec(statement).first() is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Journey step not found",
        )


def _auto_complete_evaluation_task(
    session: Session,
    user_id: uuid.UUID,
    journey_step_id: uuid.UUID,
) -> None:
    """Complete the step's evaluation task, if the step belongs to the user.

    v3 tasks carry task_key "run_evaluation"; v1/v2 tasks are matched by title.
    The step and journey status are synced so a v3 step can complete.
    """
    statement = (
        select(JourneyTask)
        .join(JourneyStep, JourneyTask.step_id == JourneyStep.id)
        .join(Journey, JourneyStep.journey_id == Journey.id)
        .where(
            JourneyTask.step_id == journey_step_id,
            Journey.user_id == user_id,
            or_(
                JourneyTask.task_key == journey_service.EVALUATION_TASK_KEY,
                JourneyTask.title == LEGACY_EVALUATION_TASK_TITLE,
            ),
            JourneyTask.is_completed == False,  # noqa: E712
        )
    )
    task = session.exec(statement).first()
    if task:
        task.is_completed = True
        task.completed_at = datetime.now(timezone.utc)
        session.add(task)
        journey_service.sync_step_after_task_change(session, task.step, task)


# ---------------------------------------------------------------------------
# CRUD operations
# ---------------------------------------------------------------------------


# ---------------------------------------------------------------------------
# Free vs. pass split (task #312, audit §5 Q2)
# ---------------------------------------------------------------------------

# Multi-year model outputs: pass only. Monthly cashflow, cash needed and the
# yields stay free.
MULTI_YEAR_FIELDS = (
    "total_operational_cf",
    "total_financing_cf",
    "total_net_cf_before_tax",
    "total_net_cf_after_tax",
    "total_operating_cf_after_tax",
    "exit_net_sale_proceeds",
    "total_equity_invested",
    "final_equity_kpi",
)


def limit_to_free(result: EvaluationResult) -> int:
    """Strip pass-only parts in place; return how many red flags were hidden.

    Free: monthly cashflow, cash needed, yields and the top red flag (flags
    are sorted most severe first).
    """
    result.annual_rows = []
    for name in MULTI_YEAR_FIELDS:
        setattr(result, name, 0.0)
    hidden = max(0, len(result.red_flags) - 1)
    result.red_flags = result.red_flags[:1]
    return hidden


def limit_results_dict_to_free(results: dict) -> dict:
    """Same split for a stored results dict (returns a copy)."""
    limited = dict(results)
    limited["annual_rows"] = []
    for name in MULTI_YEAR_FIELDS:
        if name in limited:
            limited[name] = 0.0
    flags = limited.get("red_flags") or []
    limited["red_flags"] = flags[:1]
    return limited


#: Stored-result keys the list needs. Rows saved before these were stored
#: get them on first read (backfill on read).
LIST_RESULT_KEYS = ("equity", "red_flags")


def _backfill_list_results(evaluation: PropertyEvaluation) -> bool:
    """Add missing list keys to a row's stored results; True if it changed.

    Recomputes from the stored inputs with the same calculation code and adds
    only the missing keys, so figures the user already saw never change.
    """
    results = dict(evaluation.results or {})
    missing = [key for key in LIST_RESULT_KEYS if key not in results]
    if not missing:
        return False
    fresh = calculate_results(evaluation.inputs or {})
    for key in missing:
        results[key] = fresh[key]
    evaluation.results = results
    return True


def _empty_summary(address: str | None) -> dict:
    """List-row figures for a row whose figures can't be computed."""
    return {
        "address": address,
        "cash_needed": None,
        "red_flags_high": None,
        "red_flags_total": None,
        "red_flags_hidden": None,
    }


def summarize_evaluations(
    session: Session,
    evaluations: list[PropertyEvaluation],
    full: bool,
) -> list[dict]:
    """List-row figures for the "Your properties" table, one dict per row.

    Without the pass (``full`` false) only the free part is counted: the top
    red flag (flags are stored most severe first), plus how many more the pass
    shows. Cash needed and monthly cashflow are free.

    Rows saved before equity or red flags were stored are backfilled on first
    read and committed. A row that fails gets None figures (logged), never an
    error for the whole list.
    """
    summaries: list[dict] = []
    changed = False
    for evaluation in evaluations:
        property_info = (evaluation.inputs or {}).get("property_info", {})
        address = property_info.get("address") or None
        try:
            changed = _backfill_list_results(evaluation) or changed
            results = evaluation.results
            flags = list(results["red_flags"] or [])
            cash_needed = float(results["equity"])
        except Exception:
            logger.exception(
                "Could not compute list figures for evaluation %s", evaluation.id
            )
            summaries.append(_empty_summary(address))
            continue
        visible = flags if full else flags[:1]
        summaries.append(
            {
                "address": address,
                "cash_needed": cash_needed,
                "red_flags_high": sum(
                    1 for f in visible if f.get("severity") == "high"
                ),
                "red_flags_total": len(visible),
                "red_flags_hidden": len(flags) - len(visible),
            }
        )
    if changed:
        session.commit()
    return summaries


def save_evaluation(
    session: Session,
    user_id: uuid.UUID,
    data: PropertyEvaluationCreate,
) -> PropertyEvaluation:
    """Compute results, persist the evaluation and auto-complete its journey task.

    The evaluation is private: it has no share link until the owner creates one.

    Args:
        session: Sync database session.
        user_id: Authenticated user's UUID.
        data: Validated creation inputs.

    Returns:
        Persisted PropertyEvaluation model.

    Raises:
        HTTPException: 404 if journey_step_id is not one of the user's steps.
    """
    if data.journey_step_id:
        _ensure_step_owned(session, user_id, data.journey_step_id)

    results = calculate_results(data.inputs)

    property_info = data.inputs.get("property_info", {})
    purchase_price = property_info.get("purchase_price", 0)
    square_meters = property_info.get("square_meters", 0)
    state_code = property_info.get("state_code") or None

    evaluation = PropertyEvaluation(
        user_id=user_id,
        journey_step_id=data.journey_step_id,
        name=data.name,
        purchase_price=purchase_price,
        square_meters=square_meters,
        state_code=state_code,
        inputs=data.inputs,
        cashflow_after_tax=results["monthly_cashflow_after_tax"],
        # Store as percentage for display in saved evaluations list
        gross_rental_yield=results["gross_rental_yield"] * 100,
        return_on_equity=(
            results.get("final_equity_kpi", 0) / results["total_equity_invested"]
            if results.get("total_equity_invested", 0) > 0
            else 0.0
        ),
        is_positive_cashflow=results["monthly_cashflow_after_tax"] >= 0,
        results=results,
    )
    session.add(evaluation)

    if data.journey_step_id:
        _auto_complete_evaluation_task(session, user_id, data.journey_step_id)

    session.commit()
    session.refresh(evaluation)
    return evaluation


def get_evaluation(
    session: Session,
    eval_id: uuid.UUID,
    user_id: uuid.UUID,
) -> PropertyEvaluation:
    """Get an evaluation by ID with ownership check."""
    evaluation = session.get(PropertyEvaluation, eval_id)
    if not evaluation or evaluation.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Evaluation not found",
        )
    return evaluation


def get_by_share_id(session: Session, share_id: str) -> PropertyEvaluation:
    """Get an evaluation by share_id (no auth required)."""
    statement = select(PropertyEvaluation).where(
        PropertyEvaluation.share_id == share_id,
    )
    evaluation = session.exec(statement).first()
    if not evaluation:
        raise shared_not_found("Shared evaluation not found")
    return evaluation


def count_user_evaluations(session: Session, user_id: uuid.UUID) -> int:
    """Count saved evaluations owned by the user."""
    statement = select(func.count()).where(PropertyEvaluation.user_id == user_id)
    return int(session.exec(statement).one())


MAX_USER_EVALUATIONS = 500


def list_user_evaluations(
    session: Session,
    user_id: uuid.UUID,
    *,
    limit: int = MAX_USER_EVALUATIONS,
) -> list[PropertyEvaluation]:
    """Get saved evaluations for a user, newest first (bounded by limit)."""
    statement = (
        select(PropertyEvaluation)
        .where(PropertyEvaluation.user_id == user_id)
        .order_by(PropertyEvaluation.created_at.desc())
        .limit(limit)
    )
    return list(session.exec(statement).all())


def list_step_evaluations(
    session: Session,
    journey_step_id: uuid.UUID,
    user_id: uuid.UUID,
    *,
    limit: int = MAX_USER_EVALUATIONS,
) -> list[PropertyEvaluation]:
    """Get evaluations for a specific journey step owned by the user, newest first."""
    statement = (
        select(PropertyEvaluation)
        .where(PropertyEvaluation.journey_step_id == journey_step_id)
        .where(PropertyEvaluation.user_id == user_id)
        .order_by(PropertyEvaluation.created_at.desc())
        .limit(limit)
    )
    return list(session.exec(statement).all())


def delete_evaluation(
    session: Session,
    eval_id: uuid.UUID,
    user_id: uuid.UUID,
) -> None:
    """Delete an evaluation with ownership check."""
    evaluation = get_evaluation(session, eval_id, user_id)
    session.delete(evaluation)
    session.commit()
