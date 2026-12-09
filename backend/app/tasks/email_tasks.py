"""Transactional email tasks."""

import logging
import uuid

from sqlmodel import Session

from app.core.db import engine
from app.services.pass_confirmation import send_pass_confirmation
from app.worker import celery_app

logger = logging.getLogger(__name__)


@celery_app.task(
    bind=True,
    name="app.tasks.email_tasks.send_pass_confirmation",
    max_retries=5,
    default_retry_delay=120,
)
def send_pass_confirmation_task(self, purchase_id: str) -> bool:  # type: ignore[misc]
    """Send the §312f(3) order confirmation for one pass purchase (once)."""
    try:
        purchase_uuid = uuid.UUID(purchase_id)
    except ValueError:
        logger.error("invalid purchase id %r", purchase_id)
        return False
    try:
        with Session(engine) as session:
            return send_pass_confirmation(session, purchase_uuid)
    except Exception as exc:
        logger.exception("pass confirmation %s failed; retrying", purchase_id)
        raise self.retry(exc=exc) from exc
