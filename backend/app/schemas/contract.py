"""Contract explainer API schemas."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, computed_field

from app.core.data_retention import get_document_expiry
from app.core.legal import LEGAL_DISCLAIMER_TEXT

_SHARED_UPGRADE_CTA = "Sign up to see the full analysis — all clauses, notary checklist, and risk assessment."

# Must match contract_service.FREE_TIER_CLAUSE_LIMIT — kept here to avoid a
# circular import between schemas and services.
_SHARED_PREVIEW_CLAUSE_LIMIT = 3


class ClauseExplanation(BaseModel):
    """A single analyzed clause from a Kaufvertrag."""

    model_config = ConfigDict(from_attributes=True)

    section_name: str
    section_name_en: str
    original_text: str
    plain_english_explanation: str
    risk_level: Literal["low", "medium", "high"]
    risk_reason: str
    is_unusual: bool
    unusual_terms: list[str]
    page_number: int | None = None


class NotaryQuestion(BaseModel):
    """A question to ask the notary."""

    question: str
    related_clause: str
    priority: Literal["essential", "recommended", "optional"]


class ContractAnalysisResponse(BaseModel):
    """Full response for a contract analysis."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    filename: str
    share_id: str | None
    summary: str | None
    analyzed_clauses: list[ClauseExplanation] | None
    notary_checklist: list[NotaryQuestion] | None
    overall_risk_assessment: str | None
    overall_risk_explanation: str | None
    purchase_price: float | None = None
    clause_count: int
    is_truncated: bool
    language: Literal["en", "de"] = Field(
        default="en", description="Language the AI explanations are written in"
    )
    created_at: datetime

    @computed_field  # type: ignore[prop-decorator]
    @property
    def disclaimer(self) -> str:
        """RDG/StBerG disclaimer — fixed server-side, never caller-supplied."""
        return LEGAL_DISCLAIMER_TEXT

    @computed_field  # type: ignore[prop-decorator]
    @property
    def expires_at(self) -> datetime:
        """When the daily purge deletes this analysis (within 24 hours after)."""
        return get_document_expiry(self.created_at)


class ContractSharedPreviewResponse(BaseModel):
    """Limited response for unauthenticated shared contract previews.

    Exposes at most 3 clauses and the overall risk level to encourage
    sign-up, without giving away the full premium analysis.
    """

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    filename: str
    share_id: str | None
    summary: str | None
    analyzed_clauses: list[ClauseExplanation]  # max 3
    overall_risk_assessment: str | None
    clause_count: int
    is_truncated: bool
    requires_subscription: bool
    upgrade_cta: str
    language: Literal["en", "de"] = Field(
        default="en", description="Language the AI explanations are written in"
    )
    created_at: datetime

    @computed_field  # type: ignore[prop-decorator]
    @property
    def disclaimer(self) -> str:
        """RDG/StBerG disclaimer — fixed server-side, never caller-supplied."""
        return LEGAL_DISCLAIMER_TEXT

    @classmethod
    def from_full_response(
        cls, r: "ContractAnalysisResponse"
    ) -> "ContractSharedPreviewResponse":
        preview_clauses = (r.analyzed_clauses or [])[:_SHARED_PREVIEW_CLAUSE_LIMIT]
        return cls(
            id=r.id,
            filename=r.filename,
            share_id=r.share_id,
            summary=r.summary,
            analyzed_clauses=preview_clauses,
            overall_risk_assessment=r.overall_risk_assessment,
            clause_count=r.clause_count,
            is_truncated=r.clause_count > _SHARED_PREVIEW_CLAUSE_LIMIT,
            requires_subscription=True,
            upgrade_cta=_SHARED_UPGRADE_CTA,
            language=r.language,
            created_at=r.created_at,
        )


class ContractAnalysisListItem(BaseModel):
    """Summary item for listing analyses."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    filename: str
    share_id: str | None
    overall_risk_assessment: str | None
    clause_count: int
    language: Literal["en", "de"] = Field(
        default="en", description="Language the AI explanations are written in"
    )
    created_at: datetime

    @computed_field  # type: ignore[prop-decorator]
    @property
    def expires_at(self) -> datetime:
        """When the daily purge deletes this analysis (within 24 hours after)."""
        return get_document_expiry(self.created_at)


class ContractAnalysisListResponse(BaseModel):
    """Paginated list of contract analyses."""

    data: list[ContractAnalysisListItem]
    total: int
    page: int
    page_size: int


class ContractTextRequest(BaseModel):
    """Request body for analyzing pasted contract text."""

    text: str
    # Accepted for backwards compatibility but not stored: filenames often
    # contain personal data, so analyses get a generic label instead (GDPR).
    filename: str = Field(default="Pasted contract", max_length=255, deprecated=True)
