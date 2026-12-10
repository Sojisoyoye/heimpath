"""Click log for affiliate partner cards (task #314).

The card opens the partner's site in a new tab and posts the click here, so
partner reports (leads, commissions) can be reconciled with our own counts.
No personal data is stored: no user, IP address or user agent.
"""

import uuid
from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func, select

from app.api.deps import SessionDep, get_current_active_superuser
from app.core.partners import (
    PARTNER_CALCULATORS,
    PARTNER_CATEGORIES,
    PARTNER_IDS,
    PARTNER_PLACEMENTS,
)
from app.models import PartnerClick
from app.services import rate_limit_service

router = APIRouter(prefix="/partners", tags=["partners"])


def _allowed(value: str, allowed: frozenset[str], name: str) -> str:
    if value not in allowed:
        raise ValueError(f"unknown {name}")
    return value


class PartnerClickRequest(BaseModel):
    partner: str = Field(max_length=40)
    category: str = Field(max_length=20)
    placement: str = Field(max_length=30)
    calculator: str = Field(max_length=40)

    @field_validator("partner")
    @classmethod
    def _partner(cls, v: str) -> str:
        return _allowed(v, PARTNER_IDS, "partner")

    @field_validator("category")
    @classmethod
    def _category(cls, v: str) -> str:
        return _allowed(v, PARTNER_CATEGORIES, "category")

    @field_validator("placement")
    @classmethod
    def _placement(cls, v: str) -> str:
        return _allowed(v, PARTNER_PLACEMENTS, "placement")

    @field_validator("calculator")
    @classmethod
    def _calculator(cls, v: str) -> str:
        return _allowed(v, PARTNER_CALCULATORS, "calculator")


class PartnerClickCount(BaseModel):
    partner: str
    calculator: str
    day: str
    clicks: int


class PartnerClickReport(BaseModel):
    days: int
    data: list[PartnerClickCount]


@router.post("/click", status_code=status.HTTP_204_NO_CONTENT)
def log_partner_click(
    body: PartnerClickRequest, session: SessionDep, request: Request
) -> None:
    """Record one partner card click (no auth; IP rate-limited, IP not stored)."""
    if not request.client:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Service temporarily unavailable.",
        )
    info = rate_limit_service.record_click_attempt(request.client.host)
    if info.is_locked:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many requests. Please try again later.",
            headers={"Retry-After": str(rate_limit_service.CLICK_LOCKOUT_SECONDS)},
        )
    session.add(PartnerClick(id=uuid.uuid4(), **body.model_dump()))
    session.commit()


@router.get(
    "/clicks",
    dependencies=[Depends(get_current_active_superuser)],
)
def partner_click_report(
    session: SessionDep,
    days: Annotated[int, Query(ge=1, le=366)] = 30,
) -> PartnerClickReport:
    """Clicks per partner, calculator and UTC day (superuser only)."""
    since = datetime.now(timezone.utc) - timedelta(days=days)
    day = func.date(func.timezone("UTC", PartnerClick.created_at))
    rows = session.execute(
        select(
            PartnerClick.partner,
            PartnerClick.calculator,
            day.label("day"),
            func.count().label("clicks"),
        )
        .where(PartnerClick.created_at >= since)
        .group_by(PartnerClick.partner, PartnerClick.calculator, day)
        .order_by(day.desc(), PartnerClick.partner, PartnerClick.calculator)
    ).all()
    return PartnerClickReport(
        days=days,
        data=[
            PartnerClickCount(
                partner=r.partner,
                calculator=r.calculator,
                day=r.day.isoformat(),
                clicks=r.clicks,
            )
            for r in rows
        ],
    )
