"""Celery beat tasks for scheduled background jobs.

Replaces the APScheduler jobs that previously ran inside the FastAPI web worker
process. Running these as Celery beat tasks prevents scheduler failures from
destabilising web workers and eliminates duplicate execution in multi-worker
deployments.
"""

import asyncio
import logging

import sentry_sdk
from sqlmodel import Session

from app.core.database import AsyncSessionLocal, async_engine
from app.core.db import engine
from app.services.document_retention_service import run_document_retention
from app.services.document_service import mark_stuck_documents_failed
from app.services.lead_drip_service import send_due as send_due_drip_emails
from app.services.pass_service import process_pass_expiries
from app.services.portfolio_service import generate_recurring_transactions
from app.services.scheduler_service import record_job_run
from app.worker import celery_app

logger = logging.getLogger(__name__)


@celery_app.task(name="app.tasks.scheduled_tasks.generate_recurring_transactions")
def generate_recurring_transactions_task() -> int:
    """Generate recurring portfolio transactions for all users.

    Scheduled every Monday at 02:00 UTC via Celery beat.
    Captures exceptions to Sentry; always records a job-run heartbeat.

    Returns:
        Number of new transaction entries created (0 on failure).
    """
    try:
        with Session(engine) as session:
            count = generate_recurring_transactions(session)
        if count == 0:
            logger.warning(
                "recurring_generation produced 0 transactions — "
                "verify that recurring portfolio entries exist"
            )
        else:
            logger.info("Recurring transactions generated: %d", count)
        return count
    except Exception as exc:
        sentry_sdk.capture_exception(exc)
        logger.exception("Recurring transaction generation failed")
        return 0
    finally:
        record_job_run("recurring_generation")


async def _cleanup_stuck_documents_async() -> int:
    """Async core of cleanup_stuck_documents_task."""
    async with AsyncSessionLocal() as session:
        return await mark_stuck_documents_failed(session)


@celery_app.task(name="app.tasks.scheduled_tasks.cleanup_stuck_documents")
def cleanup_stuck_documents_task() -> int:
    """Mark PROCESSING documents stuck longer than the timeout as FAILED.

    Scheduled every 5 minutes via Celery beat. Recovers documents whose
    worker crashed or timed out without updating their status.
    Always records a job-run heartbeat.

    Returns:
        Number of documents marked as failed (0 on error or nothing to do).
    """

    async def _run() -> int:
        await async_engine.dispose()
        return await _cleanup_stuck_documents_async()

    try:
        count = asyncio.run(_run())
        if count:
            logger.info("Stuck document cleanup: marked %d as failed", count)
        return count
    except Exception as exc:
        sentry_sdk.capture_exception(exc)
        logger.exception("Stuck document cleanup failed")
        return 0
    finally:
        record_job_run("stuck_document_cleanup")


async def _purge_expired_documents_async() -> int:
    """Async core of purge_expired_documents_task."""
    async with AsyncSessionLocal() as session:
        result = await run_document_retention(session)
        return result.deleted


@celery_app.task(name="app.tasks.scheduled_tasks.purge_expired_documents")
def purge_expired_documents_task() -> int:
    """Delete uploaded documents older than the GDPR retention window.

    Scheduled daily at 03:15 UTC via Celery beat. The job-run heartbeat is
    recorded only after a successful run, so a failing purge goes stale in
    the admin job health (and the exception is reported to Sentry).

    Returns:
        Number of documents deleted (0 on error or nothing to do).
    """

    async def _run() -> int:
        await async_engine.dispose()
        return await _purge_expired_documents_async()

    try:
        count = asyncio.run(_run())
    except Exception as exc:
        sentry_sdk.capture_exception(exc)
        logger.exception("Document retention purge failed")
        return 0
    record_job_run("document_retention_purge")
    return count


@celery_app.task(name="app.tasks.scheduled_tasks.process_pass_expiries")
def process_pass_expiries_task() -> dict[str, int]:
    """Hourly: roll over finished pass windows and send reminders (#312).

    Heartbeat only on success, like the retention purge, so a failing job
    shows up as stale in the scheduler health check. The order-confirmation
    sweep runs either way: a failed expiry run must not hold back emails.
    """
    result: dict[str, int] = {"expired": 0, "reminded": 0}
    try:
        with Session(engine) as session:
            result = process_pass_expiries(session)
    except Exception as exc:
        sentry_sdk.capture_exception(exc)
        logger.exception("Pass expiry processing failed")
    else:
        record_job_run("pass_expiries")
        logger.info("pass expiries processed: %s", result)
    result["confirmations_requeued"] = _sweep_pass_confirmations()
    return result


def _sweep_pass_confirmations() -> int:
    """Re-queue order confirmations that never went out (#312). Never raises."""
    from app.services.pass_service import due_confirmations
    from app.tasks.email_tasks import send_pass_confirmation_task

    try:
        with Session(engine) as session:
            retry, _ = due_confirmations(session)
        for purchase_id in retry:
            send_pass_confirmation_task.delay(str(purchase_id))
    except Exception as exc:
        sentry_sdk.capture_exception(exc)
        logger.exception("Pass confirmation sweep failed")
        return 0
    return len(retry)


@celery_app.task(name="app.tasks.scheduled_tasks.send_lead_drip_emails")
def send_lead_drip_emails_task() -> dict[str, int]:
    """Every 15 minutes: send due emails of the lead drip sequence (#316).

    Heartbeat only on success, so a failing job shows up as stale in the
    scheduler health check.
    """
    try:
        with Session(engine) as session:
            result = send_due_drip_emails(session)
    except Exception as exc:
        sentry_sdk.capture_exception(exc)
        logger.exception("Lead drip sending failed")
        return {"sent": 0, "stopped": 0, "failed": 0}
    record_job_run("lead_drip")
    summary = {"sent": result.sent, "stopped": result.stopped, "failed": result.failed}
    logger.info("lead drip run: %s", summary)
    return summary
