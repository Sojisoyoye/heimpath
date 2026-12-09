"""Tests that AI analysis responses always carry the RDG/StBerG disclaimer."""

import uuid
from datetime import datetime, timezone

from app.core.legal import LEGAL_DISCLAIMER_TEXT
from app.schemas.contract import (
    ContractAnalysisResponse,
    ContractSharedPreviewResponse,
)
from app.schemas.document import DocumentTranslationResponse


def _contract_response() -> ContractAnalysisResponse:
    return ContractAnalysisResponse(
        id=uuid.uuid4(),
        filename="kaufvertrag.pdf",
        share_id=None,
        summary="Summary",
        analyzed_clauses=[],
        notary_checklist=[],
        overall_risk_assessment="low",
        overall_risk_explanation="Fine",
        clause_count=0,
        is_truncated=False,
        created_at=datetime.now(timezone.utc),
    )


class TestLegalDisclaimerText:
    def test_mentions_rdg_and_stberg(self) -> None:
        assert "RDG" in LEGAL_DISCLAIMER_TEXT
        assert "StBerG" in LEGAL_DISCLAIMER_TEXT

    def test_names_professionals_it_does_not_replace(self) -> None:
        for profession in ("Notar", "Rechtsanwalt", "Steuerberater"):
            assert profession in LEGAL_DISCLAIMER_TEXT


class TestContractResponsesIncludeDisclaimer:
    def test_full_analysis_response_has_disclaimer(self) -> None:
        response = _contract_response()

        assert response.disclaimer == LEGAL_DISCLAIMER_TEXT
        assert response.model_dump()["disclaimer"] == LEGAL_DISCLAIMER_TEXT

    def test_shared_preview_response_has_disclaimer(self) -> None:
        preview = ContractSharedPreviewResponse.from_full_response(_contract_response())

        assert preview.disclaimer == LEGAL_DISCLAIMER_TEXT


class TestDocumentTranslationResponseIncludesDisclaimer:
    def test_translation_response_has_disclaimer(self) -> None:
        response = DocumentTranslationResponse(
            id=uuid.uuid4(),
            document_id=uuid.uuid4(),
            source_language="de",
            target_language="en",
            translated_pages=[],
            clauses_detected=[],
            risk_warnings=[],
        )

        assert response.disclaimer == LEGAL_DISCLAIMER_TEXT
        assert "disclaimer" in response.model_dump()
