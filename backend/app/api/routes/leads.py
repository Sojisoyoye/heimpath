"""Checklist lead magnet endpoints with double opt-in (task #315)."""

from fastapi import APIRouter, HTTPException, Request, status
from pydantic import BaseModel, EmailStr, Field

from app._models_sqlmodel import PreferredLanguage
from app.api.deps import SessionDep
from app.services import lead_service, rate_limit_service

router = APIRouter(prefix="/leads", tags=["leads"])


class LeadRequest(BaseModel):
    email: EmailStr
    consent: bool
    source: str = Field(default="checklist_page", max_length=50)
    utm_source: str | None = Field(default=None, max_length=100)
    utm_medium: str | None = Field(default=None, max_length=100)
    utm_campaign: str | None = Field(default=None, max_length=100)
    # Language of the page the form is on; the emails are sent in it.
    language: PreferredLanguage | None = None
    # Honeypot: hidden in the form, so only bots fill it in.
    website: str | None = Field(default=None, max_length=200)


class LeadAccepted(BaseModel):
    message: str


class LeadConsentText(BaseModel):
    consent_text: str
    checklist_title: str


class TokenRequest(BaseModel):
    token: str = Field(max_length=2000)


class ConfirmResponse(BaseModel):
    download_url: str
    checklist_title: str


class UnsubscribeResponse(BaseModel):
    unsubscribed: bool


_ACCEPTED = LeadAccepted(
    message="Check your inbox: we sent you a link to confirm and get the checklist."
)


@router.get("/consent", response_model=LeadConsentText)
def get_consent_text() -> LeadConsentText:
    """The consent wording the form must show."""
    return LeadConsentText(
        consent_text=lead_service.CONSENT_TEXT,
        checklist_title=lead_service.CHECKLIST_TITLE,
    )


@router.post("/", response_model=LeadAccepted, status_code=status.HTTP_202_ACCEPTED)
def request_checklist(
    body: LeadRequest, request: Request, session: SessionDep
) -> LeadAccepted:
    """Ask for the checklist. Always answers the same way, so it reveals
    nothing about whether an email is already on the list."""
    if body.website:
        return _ACCEPTED  # bot: pretend success, store nothing
    if not body.consent:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "consent_required",
                "message": "Please tick the box so we can email you the checklist.",
            },
        )
    client_ip = request.client.host if request.client else None
    if client_ip and rate_limit_service.record_lead_ip(client_ip).is_locked:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={
                "code": "too_many_requests",
                "message": "Too many requests. Please try again in an hour.",
            },
        )
    email = lead_service.normalise_email(str(body.email))
    if rate_limit_service.record_lead_email(email).is_locked:
        return _ACCEPTED  # quietly stop repeat sends to one address
    utm = {
        key: value
        for key, value in (
            ("utm_source", body.utm_source),
            ("utm_medium", body.utm_medium),
            ("utm_campaign", body.utm_campaign),
        )
        if value
    }
    lead_service.request_checklist(
        session,
        email=email,
        source=body.source,
        utm=utm or None,
        language=body.language,
    )
    return _ACCEPTED


@router.post("/confirm", response_model=ConfirmResponse)
def confirm_lead(body: TokenRequest, session: SessionDep) -> ConfirmResponse:
    """Confirm the email from the link and return the checklist download."""
    result = lead_service.confirm(session, body.token)
    if result is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "link_invalid",
                "message": "This link is invalid or has expired. Please request the checklist again.",
            },
        )
    return ConfirmResponse(
        download_url=result.download_url,
        checklist_title=lead_service.CHECKLIST_TITLE,
    )


@router.post("/unsubscribe", response_model=UnsubscribeResponse)
def unsubscribe_lead(body: TokenRequest, session: SessionDep) -> UnsubscribeResponse:
    """Unsubscribe from the footer link (page flow)."""
    if not lead_service.unsubscribe(session, body.token):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "link_invalid", "message": "This link is invalid."},
        )
    return UnsubscribeResponse(unsubscribed=True)


@router.post("/unsubscribe/one-click", response_model=UnsubscribeResponse)
def unsubscribe_lead_one_click(token: str, session: SessionDep) -> UnsubscribeResponse:
    """RFC 8058 one-click unsubscribe (List-Unsubscribe-Post)."""
    if not lead_service.unsubscribe(session, token):
        raise HTTPException(status_code=400, detail="Invalid token")
    return UnsubscribeResponse(unsubscribed=True)
