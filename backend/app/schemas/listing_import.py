"""Schemas for listing import (structured extraction from listing text/PDF)."""

from typing import Literal

from pydantic import BaseModel, Field


class ListingExtraction(BaseModel):
    """Facts extracted from a listing. Every field is optional: only values
    stated in the listing are returned."""

    address: str | None = None
    postcode: str | None = None
    city: str | None = None
    state_code: str | None = Field(default=None, max_length=2)
    living_space_sqm: float | None = None
    rooms: float | None = None
    purchase_price_eur: float | None = None
    cold_rent_monthly_eur: float | None = None
    hausgeld_monthly_eur: float | None = None
    hausgeld_allocable_eur: float | None = None
    hausgeld_non_allocable_eur: float | None = None
    reserves_monthly_eur: float | None = None
    broker_fee_percent: float | None = None
    year_built: int | None = None
    energy_class: str | None = Field(default=None, max_length=4)
    is_leasehold: bool | None = None
    is_rented: bool | None = None
    listing_id: str | None = Field(default=None, max_length=40)
    agent_name: str | None = Field(default=None, max_length=120)
    notes: list[str] = Field(default_factory=list, max_length=6)
    language: Literal["en", "de"] = Field(
        default="en", description="Language the free-text notes are written in"
    )


class ListingImportTextRequest(BaseModel):
    """Pasted listing text."""

    text: str = Field(..., min_length=1, max_length=60_000)
