"""Celery application singleton for HeimPath background tasks."""

from celery import Celery
from celery.schedules import crontab
from celery.signals import beat_init, worker_process_init

from app.core.config import settings
from app.core.sentry import init_sentry

celery_app = Celery(
    "heimpath",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
    include=[
        "app.tasks.document_tasks",
        "app.tasks.email_tasks",
        "app.tasks.scheduled_tasks",
    ],
)
celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    result_expires=86400,  # 24 hours
    task_acks_late=True,  # ack only after completion (survive worker crash)
    task_reject_on_worker_lost=True,  # re-queue if worker dies mid-task
    worker_prefetch_multiplier=1,
    broker_connection_retry_on_startup=True,
    beat_schedule={
        "retry-failed-notifications": {
            "task": "app.tasks.document_tasks.retry_failed_notifications",
            "schedule": crontab(minute=0),  # hourly
        },
        "generate-recurring-transactions": {
            "task": "app.tasks.scheduled_tasks.generate_recurring_transactions",
            "schedule": crontab(day_of_week=1, hour=2, minute=0),  # Monday 02:00 UTC
        },
        "cleanup-stuck-documents": {
            "task": "app.tasks.scheduled_tasks.cleanup_stuck_documents",
            "schedule": crontab(minute="*/30"),  # every 30 minutes
        },
        "purge-expired-documents": {
            "task": "app.tasks.scheduled_tasks.purge_expired_documents",
            "schedule": crontab(hour=3, minute=15),  # daily 03:15 UTC (GDPR retention)
        },
        "process-pass-expiries": {
            "task": "app.tasks.scheduled_tasks.process_pass_expiries",
            # Hourly: roll finished pass windows, send reminders (#312)
            "schedule": crontab(minute=40),
        },
        "send-lead-drip-emails": {
            "task": "app.tasks.scheduled_tasks.send_lead_drip_emails",
            # Every 15 minutes, so a shortened staging "day" still works (#316)
            "schedule": crontab(minute="5,20,35,50"),
        },
    },
)


@worker_process_init.connect
def _init_sentry_in_worker(**_kwargs: object) -> None:
    """Report task errors to Sentry with the same PII scrubbing as the API."""
    init_sentry()


@beat_init.connect
def _init_sentry_in_beat(**_kwargs: object) -> None:
    """Report beat scheduler errors to Sentry with the same PII scrubbing."""
    init_sentry()
