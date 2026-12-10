"""Admin endpoints for scheduler job monitoring and manual triggering."""

import logging
import uuid
from datetime import datetime, timedelta, timezone

import sentry_sdk
from fastapi import APIRouter, Depends, HTTPException
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel
from sqlalchemy import func
from sqlmodel import Session, select

from app.api.deps import SessionDep, get_current_active_superuser
from app.core.database import AsyncSessionLocal
from app.core.db import engine
from app.models.feedback import Feedback
from app.models.journey import Journey
from app.models.pass_purchase import PassPurchase
from app.models.user import User
from app.schemas.admin import GrowthMetricsResponse, TranslatorUsageResponse
from app.services.document_retention_service import run_document_retention
from app.services.document_service import mark_stuck_documents_failed
from app.services.pass_service import process_pass_expiries, refund_pass
from app.services.portfolio_service import generate_recurring_transactions
from app.services.quota_service import get_usage_stats
from app.services.scheduler_service import get_last_run, record_job_run

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/admin", tags=["admin"])

# Known scheduler jobs with their expected run intervals in seconds.
# The health endpoint flags any job not seen within 2× its interval.
_JOB_INTERVALS: dict[str, int] = {
    "recurring_generation": 7 * 24 * 3600,  # weekly
    "stuck_document_cleanup": 5 * 60,  # every 5 minutes
    "document_retention_purge": 24 * 3600,  # daily
    "pass_expiries": 3600,  # hourly (#312)
    "lead_drip": 900,  # every 15 minutes (#316)
}


def _run_pass_expiries() -> dict[str, int]:
    with Session(engine) as session:
        return process_pass_expiries(session)


@router.get(
    "/jobs/health",
    dependencies=[Depends(get_current_active_superuser)],
)
def scheduler_health() -> dict[str, dict]:
    """Return health status for all known scheduler jobs. Superuser-only.

    A job is flagged as stale when its last recorded run is older than
    2× its expected interval, or when it has never been recorded.
    """
    now = datetime.now(timezone.utc)
    result: dict[str, dict] = {}
    for job_name, interval_secs in _JOB_INTERVALS.items():
        last_run = get_last_run(job_name)
        threshold = timedelta(seconds=interval_secs * 2)
        if last_run is None:
            status = "never_run"
            stale = True
        elif now - last_run > threshold:
            status = "stale"
            stale = True
        else:
            status = "ok"
            stale = False
        result[job_name] = {
            "last_run": last_run.isoformat() if last_run else None,
            "status": status,
            "stale": stale,
        }
    return result


@router.post(
    "/jobs/{job_name}/trigger",
    dependencies=[Depends(get_current_active_superuser)],
    status_code=202,
)
async def trigger_job(job_name: str) -> dict[str, str]:
    """Manually trigger a scheduler job and return the result. Superuser-only.

    Use this to recover from a silent job failure without restarting the
    service.  The job runs synchronously in the request; the response
    includes the number of items processed.
    """
    if job_name not in _JOB_INTERVALS:
        raise HTTPException(status_code=404, detail=f"Unknown job: {job_name}")

    try:
        extra: dict[str, str] = {}
        if job_name == "recurring_generation":
            with Session(engine) as session:
                count = generate_recurring_transactions(session)
            if count == 0:
                logger.warning(
                    "Manual trigger of recurring_generation produced 0 transactions"
                )
            else:
                logger.info(
                    "Manual trigger of recurring_generation produced %d transactions",
                    count,
                )
        elif job_name == "document_retention_purge":
            async with AsyncSessionLocal() as session:
                purge = await run_document_retention(session)
            count = purge.deleted
            extra["contract_analyses_deleted"] = str(purge.contract_analyses_deleted)
            logger.info(
                "Manual trigger of document_retention_purge: deleted %d documents, "
                "%d contract analyses",
                count,
                purge.contract_analyses_deleted,
            )
        elif job_name == "pass_expiries":
            # Sync DB work: run it in the threadpool, not on the event loop.
            outcome = await run_in_threadpool(_run_pass_expiries)
            count = outcome["expired"]
            extra["reminded"] = str(outcome["reminded"])
            logger.info("Manual trigger of pass_expiries: %s", outcome)
        else:  # stuck_document_cleanup
            async with AsyncSessionLocal() as session:
                count = await mark_stuck_documents_failed(session)
            logger.info(
                "Manual trigger of stuck_document_cleanup: marked %d as failed", count
            )

        record_job_run(job_name)
        return {"job": job_name, "status": "triggered", "count": str(count), **extra}

    except Exception as exc:
        sentry_sdk.capture_exception(exc)
        logger.exception("Manual trigger of job '%s' failed", job_name)
        raise HTTPException(
            status_code=500, detail=f"Job '{job_name}' failed during manual trigger"
        ) from exc


@router.get(
    "/usage/translator",
    dependencies=[Depends(get_current_active_superuser)],
)
def translator_usage() -> TranslatorUsageResponse:
    """Return current-month Azure Translator character usage. Superuser-only."""
    return TranslatorUsageResponse(**get_usage_stats())


@router.get(
    "/growth-metrics",
    dependencies=[Depends(get_current_active_superuser)],
)
def growth_metrics(session: SessionDep) -> GrowthMetricsResponse:
    """Return real-time growth metrics for GrowthOS. Superuser-only."""
    now = datetime.now(timezone.utc)
    week_ago = now - timedelta(days=7)
    fortnight_ago = now - timedelta(days=14)

    total_users = session.exec(select(func.count(User.id))).one()

    signups_this_week = session.exec(
        select(func.count(User.id)).where(User.created_at >= week_ago)
    ).one()

    # Activation = users who have started at least one journey
    users_with_journey = session.exec(
        select(func.count(func.distinct(Journey.user_id)))
    ).one()
    activation_rate = round(
        (users_with_journey / total_users * 100) if total_users else 0, 1
    )

    # Return visit proxy = users active (updated journey) in last 14 days / total users
    recently_active = session.exec(
        select(func.count(func.distinct(Journey.user_id))).where(
            Journey.updated_at >= fortnight_ago
        )
    ).one()
    return_visit_rate = round(
        (recently_active / total_users * 100) if total_users else 0, 1
    )

    total_feedback = session.exec(select(func.count(Feedback.id))).one()

    feedback_this_week = session.exec(
        select(func.count(Feedback.id)).where(Feedback.created_at >= week_ago)
    ).one()

    journeys_started = session.exec(select(func.count(Journey.id))).one()

    journeys_active = session.exec(
        select(func.count(Journey.id)).where(Journey.updated_at >= fortnight_ago)
    ).one()

    return GrowthMetricsResponse(
        signups=total_users,
        signups_this_week=signups_this_week,
        activation_rate=activation_rate,
        return_visit_rate=return_visit_rate,
        feedback_count=total_feedback,
        feedback_this_week=feedback_this_week,
        journeys_started=journeys_started,
        journeys_active=journeys_active,
        as_of=now.isoformat(),
    )


class FlaggedPassPurchase(BaseModel):
    """A pass purchase that needs the founder's attention (e.g. a refund)."""

    id: uuid.UUID
    user_id: uuid.UUID | None
    flagged_reason: str
    amount_cents: int
    currency: str
    stripe_payment_intent_id: str | None
    purchased_at: datetime
    refunded_at: datetime | None


@router.get(
    "/pass-purchases/flagged",
    dependencies=[Depends(get_current_active_superuser)],
)
def flagged_pass_purchases(session: SessionDep) -> list[FlaggedPassPurchase]:
    """Purchases to review, newest first. Superuser-only.

    ``duplicate_lifetime``: bought while already holding lifetime access;
    refund it in the Stripe dashboard (the refund webhook then records it).
    """
    rows = session.exec(
        select(PassPurchase)
        .where(PassPurchase.flagged_reason.is_not(None))  # type: ignore[union-attr]
        .order_by(PassPurchase.purchased_at.desc())  # type: ignore[union-attr]
    ).all()
    return [
        FlaggedPassPurchase(
            id=row.id,
            user_id=row.user_id,
            flagged_reason=row.flagged_reason,
            amount_cents=row.amount_cents,
            currency=row.currency,
            stripe_payment_intent_id=row.stripe_payment_intent_id,
            purchased_at=row.purchased_at,
            refunded_at=row.refunded_at,
        )
        for row in rows
    ]


class PassPurchaseRow(FlaggedPassPurchase):
    """A pass purchase found by the withdrawal lookup."""

    flagged_reason: str | None = None  # type: ignore[assignment]
    ordered_at: datetime | None
    duration_months: int | None


@router.get(
    "/pass-purchases",
    dependencies=[Depends(get_current_active_superuser)],
)
def find_pass_purchases(
    session: SessionDep,
    email: str | None = None,
    payment_intent_id: str | None = None,
) -> list[PassPurchaseRow]:
    """Purchases by buyer email or Stripe payment intent. Superuser-only.

    Step 4 of the withdrawal runbook (backend/README.md): find the purchase
    ID to pass to ``/pass-purchases/{id}/withdraw``.
    """
    if not email and not payment_intent_id:
        raise HTTPException(status_code=400, detail="Give email or payment_intent_id")
    query = select(PassPurchase)
    if payment_intent_id:
        query = query.where(PassPurchase.stripe_payment_intent_id == payment_intent_id)
    if email:
        query = query.join(User, User.id == PassPurchase.user_id).where(  # type: ignore[arg-type]
            func.lower(User.email) == email.strip().lower()
        )
    rows = session.exec(
        query.order_by(PassPurchase.purchased_at.desc())  # type: ignore[union-attr]
    ).all()
    return [
        PassPurchaseRow(
            id=row.id,
            user_id=row.user_id,
            flagged_reason=row.flagged_reason,
            amount_cents=row.amount_cents,
            currency=row.currency,
            stripe_payment_intent_id=row.stripe_payment_intent_id,
            purchased_at=row.purchased_at,
            refunded_at=row.refunded_at,
            ordered_at=row.ordered_at,
            duration_months=row.duration_months,
        )
        for row in rows
    ]


@router.post(
    "/pass-purchases/{purchase_id}/withdraw",
    dependencies=[Depends(get_current_active_superuser)],
)
def record_pass_withdrawal(purchase_id: uuid.UUID, session: SessionDep) -> dict:
    """End a pass after the buyer withdrew. Superuser-only.

    Use after issuing the pro-rata (partial) refund in Stripe, which by itself
    does not end the pass. Marks the purchase refunded and recomputes access.
    """
    purchase = session.get(PassPurchase, purchase_id)
    if purchase is None or not purchase.stripe_payment_intent_id:
        raise HTTPException(status_code=404, detail="Purchase not found")
    refund_pass(session, payment_intent_id=purchase.stripe_payment_intent_id)
    session.commit()
    return {"status": "withdrawn", "purchase_id": str(purchase_id)}
