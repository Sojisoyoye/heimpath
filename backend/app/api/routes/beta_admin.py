"""Admin endpoints for beta pass codes and testimonial approval (task #320)."""

import uuid
from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlmodel import select

from app.api.deps import CurrentUser, SessionDep, get_current_active_superuser
from app.models import PassRedeemCode, Testimonial
from app.services import pass_code_service

router = APIRouter(
    prefix="/admin",
    tags=["admin"],
    dependencies=[Depends(get_current_active_superuser)],
)


# ---------------------------------------------------------------------------
# Pass redeem codes
# ---------------------------------------------------------------------------


class PassCodeCreate(BaseModel):
    count: int = Field(default=1, ge=1, le=pass_code_service.MAX_CODES_PER_BATCH)
    duration_months: int = Field(default=6, ge=1, le=24)
    source: str | None = Field(default=None, max_length=100)
    note: str | None = Field(default=None, max_length=255)
    expires_at: datetime | None = None


class PassCodeRow(BaseModel):
    id: uuid.UUID
    code: str
    duration_months: int
    source: str | None
    note: str | None
    expires_at: datetime | None
    created_at: datetime
    redeemed_at: datetime | None
    redeemed_by_id: uuid.UUID | None


def _code_row(code: PassRedeemCode) -> PassCodeRow:
    return PassCodeRow(
        id=code.id,
        code=code.code,
        duration_months=code.duration_months,
        source=code.source,
        note=code.note,
        expires_at=code.expires_at,
        created_at=code.created_at,
        redeemed_at=code.redeemed_at,
        redeemed_by_id=code.redeemed_by_id,
    )


@router.post(
    "/pass-codes",
    response_model=list[PassCodeRow],
    status_code=status.HTTP_201_CREATED,
)
def create_pass_codes(
    body: PassCodeCreate, session: SessionDep, current_user: CurrentUser
) -> list[PassCodeRow]:
    """Create single-use codes, each granting a free pass. Superuser-only."""
    if body.expires_at is not None:
        expires = body.expires_at
        if expires.tzinfo is None:
            expires = expires.replace(tzinfo=timezone.utc)
        if expires <= datetime.now(timezone.utc):
            raise HTTPException(status_code=400, detail="expires_at is in the past")
    codes = pass_code_service.create_codes(
        session,
        count=body.count,
        duration_months=body.duration_months,
        source=(body.source or "").strip() or None,
        note=(body.note or "").strip() or None,
        expires_at=body.expires_at,
        created_by_id=current_user.id,
    )
    return [_code_row(code) for code in codes]


@router.get("/pass-codes", response_model=list[PassCodeRow])
def list_pass_codes(
    session: SessionDep,
    state: Literal["all", "unused", "redeemed"] = "all",
    source: str | None = None,
) -> list[PassCodeRow]:
    """All codes, newest first. Superuser-only."""
    query = select(PassRedeemCode)
    if state == "unused":
        query = query.where(PassRedeemCode.redeemed_at.is_(None))  # type: ignore[attr-defined]
    elif state == "redeemed":
        query = query.where(PassRedeemCode.redeemed_at.is_not(None))  # type: ignore[attr-defined]
    if source:
        query = query.where(PassRedeemCode.source == source)
    rows = session.exec(
        query.order_by(PassRedeemCode.created_at.desc())  # type: ignore[attr-defined]
    ).all()
    return [_code_row(code) for code in rows]


@router.delete("/pass-codes/{code_id}", status_code=status.HTTP_204_NO_CONTENT)
def revoke_pass_code(code_id: uuid.UUID, session: SessionDep) -> None:
    """Delete an unused code. Redeemed codes are kept as records."""
    code = session.get(PassRedeemCode, code_id)
    if code is None:
        raise HTTPException(status_code=404, detail="Code not found")
    if code.redeemed_at is not None:
        raise HTTPException(status_code=409, detail="A redeemed code cannot be deleted")
    session.delete(code)
    session.commit()


# ---------------------------------------------------------------------------
# Testimonials
# ---------------------------------------------------------------------------


class TestimonialAdminRow(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID | None
    quote: str
    display_name: str
    city: str | None
    country: str | None
    consent_text: str
    consent_at: datetime
    is_approved: bool
    approved_at: datetime | None
    created_at: datetime


class TestimonialApproval(BaseModel):
    is_approved: bool


def _testimonial_row(row: Testimonial) -> TestimonialAdminRow:
    return TestimonialAdminRow(
        id=row.id,
        user_id=row.user_id,
        quote=row.quote,
        display_name=row.display_name,
        city=row.city,
        country=row.country,
        consent_text=row.consent_text,
        consent_at=row.consent_at,
        is_approved=row.is_approved,
        approved_at=row.approved_at,
        created_at=row.created_at,
    )


@router.get("/testimonials", response_model=list[TestimonialAdminRow])
def list_all_testimonials(
    session: SessionDep,
    state: Literal["all", "pending", "approved"] = "pending",
) -> list[TestimonialAdminRow]:
    """Submitted testimonials, newest first. Superuser-only."""
    query = select(Testimonial)
    if state == "pending":
        query = query.where(Testimonial.is_approved.is_(False))  # type: ignore[attr-defined]
    elif state == "approved":
        query = query.where(Testimonial.is_approved.is_(True))  # type: ignore[attr-defined]
    rows = session.exec(
        query.order_by(Testimonial.created_at.desc())  # type: ignore[attr-defined]
    ).all()
    return [_testimonial_row(row) for row in rows]


@router.patch("/testimonials/{testimonial_id}", response_model=TestimonialAdminRow)
def set_testimonial_approval(
    testimonial_id: uuid.UUID, body: TestimonialApproval, session: SessionDep
) -> TestimonialAdminRow:
    """Approve (publish) or unpublish a testimonial."""
    row = session.get(Testimonial, testimonial_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Testimonial not found")
    row.is_approved = body.is_approved
    row.approved_at = datetime.now(timezone.utc) if body.is_approved else None
    session.add(row)
    session.commit()
    session.refresh(row)
    return _testimonial_row(row)


@router.delete("/testimonials/{testimonial_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_testimonial(testimonial_id: uuid.UUID, session: SessionDep) -> None:
    """Delete a testimonial, e.g. when the user withdraws consent."""
    row = session.get(Testimonial, testimonial_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Testimonial not found")
    session.delete(row)
    session.commit()
