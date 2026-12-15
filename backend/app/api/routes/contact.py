"""Public contact form (the Impressum's second fast contact channel, §5 DDG).

Messages go to CONTACT_EMAIL with the sender as Reply-To. Nothing is stored.
"""

import html
import logging
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status

from app.api.deps import require_turnstile
from app.core.config import settings
from app.schemas.contact import ContactMessageCreate, ContactMessageResponse
from app.services import rate_limit_service
from app.utils import send_email

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/contact", tags=["contact"])

UNAVAILABLE_DETAIL = "The contact form is unavailable. Please email us instead."
RATE_LIMITED_DETAIL = "Too many messages. Please try again later."


def _deliver(data: ContactMessageCreate) -> None:
    """Send the message to the support inbox. Safe to run in the background."""
    name = " ".join(data.name.split())
    body = (
        f"<p><strong>From:</strong> {html.escape(name)} "
        f"&lt;{html.escape(str(data.email))}&gt;</p>"
        f'<pre style="white-space: pre-wrap">{html.escape(data.message)}</pre>'
    )
    try:
        send_email(
            email_to=settings.CONTACT_EMAIL,
            subject=f"[HeimPath Contact] {name}",
            html_content=body,
            reply_to=str(data.email),
        )
    except Exception:
        logger.exception("Contact form email could not be sent")


@router.post("/", status_code=status.HTTP_202_ACCEPTED)
def send_contact_message(
    data: ContactMessageCreate,
    request: Request,
    background_tasks: BackgroundTasks,
    _turnstile: Annotated[None, Depends(require_turnstile)],
) -> ContactMessageResponse:
    """Send a message to the HeimPath team (no account needed)."""
    if not settings.emails_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=UNAVAILABLE_DETAIL,
        )
    client_ip = request.client.host if request.client else None
    if client_ip:
        info = rate_limit_service.record_contact_message(client_ip)
        if info.is_locked:
            retry_after = rate_limit_service.retry_after_seconds(
                info, rate_limit_service.CONTACT_MESSAGE_LOCKOUT
            )
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=RATE_LIMITED_DETAIL,
                headers={"Retry-After": str(retry_after)},
            )
    background_tasks.add_task(_deliver, data)
    return ContactMessageResponse()
