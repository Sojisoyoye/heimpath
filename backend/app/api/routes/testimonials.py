"""Public testimonials and in-app submission (task #320)."""

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep
from app.models import Testimonial

router = APIRouter(prefix="/testimonials", tags=["testimonials"])

# Shown next to the checkbox and stored with every submission as proof of
# consent. Change it only together with the frontend form copy.
CONSENT_TEXT = (
    "I agree that HeimPath may publish this quote with the name and location "
    "I entered on heimpath.com and in HeimPath marketing. I can withdraw this "
    "consent at any time by emailing support@heimpath.com."
)
MAX_PER_USER = 3
PUBLIC_LIMIT = 20


class TestimonialPublic(BaseModel):
    """An approved testimonial as shown on the site."""

    id: uuid.UUID
    quote: str
    display_name: str
    city: str | None
    country: str | None


class TestimonialListResponse(BaseModel):
    data: list[TestimonialPublic]
    consent_text: str


class TestimonialSubmit(BaseModel):
    quote: str = Field(min_length=20, max_length=600)
    display_name: str = Field(min_length=2, max_length=80)
    city: str | None = Field(default=None, max_length=80)
    country: str | None = Field(default=None, max_length=80)
    consent: bool


class TestimonialSubmitResponse(BaseModel):
    id: uuid.UUID
    is_approved: bool


def _clean(value: str | None) -> str | None:
    if value is None:
        return None
    value = value.strip()
    return value or None


@router.get("/", response_model=TestimonialListResponse)
def list_testimonials(session: SessionDep) -> TestimonialListResponse:
    """Approved testimonials, newest first. Public."""
    rows = session.exec(
        select(Testimonial)
        .where(Testimonial.is_approved.is_(True))  # type: ignore[attr-defined]
        .order_by(Testimonial.approved_at.desc())  # type: ignore[attr-defined]
        .limit(PUBLIC_LIMIT)
    ).all()
    return TestimonialListResponse(
        data=[
            TestimonialPublic(
                id=row.id,
                quote=row.quote,
                display_name=row.display_name,
                city=row.city,
                country=row.country,
            )
            for row in rows
        ],
        consent_text=CONSENT_TEXT,
    )


@router.post(
    "/",
    response_model=TestimonialSubmitResponse,
    status_code=status.HTTP_201_CREATED,
)
def submit_testimonial(
    body: TestimonialSubmit, current_user: CurrentUser, session: SessionDep
) -> TestimonialSubmitResponse:
    """Submit a testimonial. It stays private until an admin approves it."""
    if not body.consent:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "consent_required",
                "message": "Please agree to publication to submit a quote.",
            },
        )
    count = session.exec(
        select(func.count())
        .select_from(Testimonial)
        .where(Testimonial.user_id == current_user.id)
    ).one()
    if count >= MAX_PER_USER:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "limit_reached",
                "message": "Thanks, you have already shared your experience.",
            },
        )
    now = datetime.now(timezone.utc)
    row = Testimonial(
        id=uuid.uuid4(),
        user_id=current_user.id,
        quote=body.quote.strip(),
        display_name=body.display_name.strip(),
        city=_clean(body.city),
        country=_clean(body.country),
        consent_text=CONSENT_TEXT,
        consent_at=now,
        is_approved=False,
    )
    session.add(row)
    session.commit()
    return TestimonialSubmitResponse(id=row.id, is_approved=False)
