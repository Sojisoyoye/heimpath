"""Professional network directory schemas for API requests and responses."""

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.core.spoken_languages import normalize_language_codes
from app.models.professional import ProfessionalType, ServiceType


class _ProfessionalInputMixin(BaseModel):
    """Normalises ``languages`` to ISO 639-1 codes (unknown values fail) and a
    blank German bio to None."""

    @field_validator("languages", check_fields=False)
    @classmethod
    def _language_codes(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        return normalize_language_codes(value)

    @field_validator("description_de", check_fields=False)
    @classmethod
    def _blank_is_none(cls, value: str | None) -> str | None:
        return value if value and value.strip() else None


# --- Admin Requests ---


class ProfessionalCreateRequest(_ProfessionalInputMixin):
    """Request schema for creating a professional (admin only)."""

    name: str = Field(..., max_length=255)
    type: ProfessionalType
    city: str = Field(..., max_length=255)
    languages: list[str] = Field(
        ...,
        min_length=1,
        max_length=20,
        description="ISO 639-1 codes, e.g. ['de', 'en']",
    )
    description: str | None = None
    description_de: str | None = Field(
        None, description="Optional German bio provided by the professional"
    )
    email: str | None = Field(None, max_length=255)
    phone: str | None = Field(None, max_length=50)
    website: str | None = Field(None, max_length=500)
    is_verified: bool = False


class ProfessionalUpdateRequest(_ProfessionalInputMixin):
    """Request schema for updating a professional (admin only). All fields optional."""

    name: str | None = Field(None, max_length=255)
    type: ProfessionalType | None = None
    city: str | None = Field(None, max_length=255)
    languages: list[str] | None = Field(None, min_length=1, max_length=20)
    description: str | None = None
    description_de: str | None = None
    email: str | None = Field(None, max_length=255)
    phone: str | None = Field(None, max_length=50)
    website: str | None = Field(None, max_length=500)
    is_verified: bool | None = None


# --- Localized user-written text ---


class LocalizedText(BaseModel):
    """A user-written text as the reader should see it (task #323).

    ``text`` is in the reader's language when a translation exists: the
    professional's own German bio, or a machine translation
    (``is_machine_translated``). ``original`` is the text as written.
    """

    text: str
    original: str
    is_machine_translated: bool = False


# --- Professional Response ---


class ProfessionalResponse(BaseModel):
    """Professional summary for list and detail views."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    type: ProfessionalType
    city: str
    languages: list[str] = Field(description="ISO 639-1 codes, e.g. ['de', 'en']")
    description: str | None = None
    description_de: str | None = None
    description_localized: LocalizedText | None = None
    email: str | None = None
    phone: str | None = None
    website: str | None = None
    is_verified: bool
    average_rating: float
    review_count: int
    recommendation_rate: float | None = None
    review_highlights: dict | None = None
    click_count: int = 0
    created_at: datetime


# --- List Response ---


class ProfessionalListResponse(BaseModel):
    """Paginated list of professionals."""

    data: list[ProfessionalResponse]
    count: int
    total: int
    page: int
    page_size: int


# --- Review ---


class ReviewCreateRequest(BaseModel):
    """Request schema for submitting a review."""

    rating: int = Field(..., ge=1, le=5)
    comment: str | None = Field(None, max_length=2000)
    service_used: ServiceType | None = None
    language_used: str | None = Field(None, max_length=100)
    would_recommend: bool | None = None
    response_time_rating: int | None = Field(None, ge=1, le=5)


class ReviewResponse(BaseModel):
    """Response schema for a professional review."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    professional_id: uuid.UUID
    rating: int
    comment: str | None = None
    comment_localized: LocalizedText | None = None
    service_used: ServiceType | None = None
    language_used: str | None = None
    would_recommend: bool | None = None
    response_time_rating: int | None = None
    created_at: datetime


# --- Detail with Reviews ---


class ProfessionalDetailResponse(ProfessionalResponse):
    """Professional detail with reviews."""

    reviews: list[ReviewResponse] = []


# --- Saved Professional ---


class SavedProfessionalResponse(BaseModel):
    """Response schema for a saved professional record."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    professional_id: uuid.UUID
    created_at: datetime


class SavedProfessionalListResponse(BaseModel):
    """Response schema for a list of saved professionals."""

    items: list[SavedProfessionalResponse]
    total: int


# --- Contact Inquiry ---


class ContactInquiryCreateRequest(BaseModel):
    """Request schema for submitting a contact inquiry."""

    sender_name: str = Field(..., max_length=255)
    sender_email: EmailStr = Field(..., max_length=255)
    message: str = Field(..., max_length=2000)


class ContactInquiryResponse(BaseModel):
    """Response schema for a contact inquiry."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    professional_id: uuid.UUID
    sender_name: str
    sender_email: str
    status: str
    sent_at: datetime | None = None
    created_at: datetime
