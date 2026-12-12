"""Document translation API endpoints.

Provides translation services for German real estate documents using
Microsoft Azure Translator API with legal term detection and warnings.
"""

import logging

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel

from app.api.deps import CurrentUser, RequestLanguage
from app.schemas.translation import (
    BatchTranslationRequest,
    BatchTranslationResponse,
    LanguageDetectionRequest,
    LanguageDetectionResponse,
    SupportedLanguage,
    TranslationRequest,
    TranslationResponse,
)
from app.services import rate_limit_service
from app.services.legal_term_i18n import localize_warnings
from app.services.translation_service import (
    TranslationError,
    get_translation_service,
)

router = APIRouter(prefix="/translations", tags=["translations"])

logger = logging.getLogger(__name__)


# Response schemas specific to this router


class SupportedLanguageInfo(BaseModel):
    """Information about a supported language."""

    code: str
    name: str


class SupportedLanguagesResponse(BaseModel):
    """Response with list of supported languages."""

    languages: list[SupportedLanguageInfo]


# Language name mapping
LANGUAGE_NAMES = {
    "de": "German",
    "en": "English",
    "fr": "French",
    "es": "Spanish",
    "it": "Italian",
    "pl": "Polish",
    "tr": "Turkish",
    "ru": "Russian",
    "ar": "Arabic",
    "zh-Hans": "Chinese (Simplified)",
}


# Endpoints


@router.post("/translate", response_model=TranslationResponse)
async def translate_text(
    request: TranslationRequest,
    current_user: CurrentUser,
    language: RequestLanguage,
) -> TranslationResponse:
    """
    Translate text from source to target language.

    Translates the given text and optionally includes warnings for legal
    and financial terms that may require professional review.

    **Features:**
    - Neural machine translation via Microsoft Azure
    - Detection of German legal/financial terms
    - Risk level warnings for terms requiring review
    - Confidence scores for translation quality

    **Supported Languages:**
    - German (de) - primary source language
    - English (en) - primary target language
    - Plus French, Spanish, Italian, Polish, Turkish, Russian, Arabic, Chinese

    **Rate Limits:**
    - 50 translation requests per hour per user
    - Free tier: 2 million characters/month via Azure Translator
    - Character count included in response for tracking
    """
    limit_info = rate_limit_service.record_translation_request(str(current_user.id))
    if limit_info.is_locked:
        retry_after = rate_limit_service.retry_after_seconds(
            limit_info, rate_limit_service.TRANSLATION_HOURLY_LOCKOUT
        )
        logger.warning("Translation hourly limit exceeded for user %s", current_user.id)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Translation limit reached. You can make up to {rate_limit_service.TRANSLATION_HOURLY_MAX} translation requests per hour.",
            headers={"Retry-After": str(retry_after)},
        )

    translation_service = get_translation_service()
    if translation_service is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Translation service is not configured. Please set LLM_API_KEY.",
        )
    try:
        result = await translation_service.translate_with_warnings(
            text=request.text,
            source_language=request.source_language,
            target_language=request.target_language,
            include_legal_warnings=request.include_legal_warnings,
        )
        result.legal_warnings = localize_warnings(result.legal_warnings, language)
        return result
    except TranslationError as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Translation failed: {e}",
        )


@router.post("/detect", response_model=LanguageDetectionResponse)
async def detect_language(
    request: LanguageDetectionRequest,
    current_user: CurrentUser,  # noqa: ARG001 — auth only, no rate limit (detection is cheap)
) -> LanguageDetectionResponse:
    """
    Detect the language of given text.

    Returns the detected language code, confidence score, and whether
    the language is supported for translation.
    """
    translation_service = get_translation_service()
    if translation_service is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Translation service is not configured. Please set LLM_API_KEY.",
        )
    try:
        language, confidence, is_supported = await translation_service.detect_language(
            text=request.text
        )
        return LanguageDetectionResponse(
            language=language,
            confidence=confidence,
            is_supported=is_supported,
        )
    except TranslationError as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Language detection failed: {e}",
        )


@router.post("/batch", response_model=BatchTranslationResponse)
async def batch_translate(
    request: BatchTranslationRequest,
    current_user: CurrentUser,
    language: RequestLanguage,
) -> BatchTranslationResponse:
    """
    Translate multiple texts in a single request.

    More efficient for translating multiple paragraphs or document sections.
    Returns individual translations with legal warnings for each text.

    **Limits:**
    - Maximum 100 texts per request
    - Each text limited to 50,000 characters

    **Rate Limits:**
    - 50 translation requests per hour per user (shared with /translate)
    """
    limit_info = rate_limit_service.record_translation_request(str(current_user.id))
    if limit_info.is_locked:
        retry_after = rate_limit_service.retry_after_seconds(
            limit_info, rate_limit_service.TRANSLATION_HOURLY_LOCKOUT
        )
        logger.warning(
            "Translation hourly limit exceeded for user %s (batch)", current_user.id
        )
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Translation limit reached. You can make up to {rate_limit_service.TRANSLATION_HOURLY_MAX} translation requests per hour.",
            headers={"Retry-After": str(retry_after)},
        )

    translation_service = get_translation_service()
    if translation_service is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Translation service is not configured. Please set LLM_API_KEY.",
        )
    try:
        result = await translation_service.batch_translate(
            texts=request.texts,
            source_language=request.source_language,
            target_language=request.target_language,
            include_legal_warnings=request.include_legal_warnings,
        )
        for item in result.translations:
            item.legal_warnings = localize_warnings(item.legal_warnings, language)
        return result
    except TranslationError as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Batch translation failed: {e}",
        )


@router.get("/languages", response_model=SupportedLanguagesResponse)
async def get_supported_languages(
    current_user: CurrentUser,  # noqa: ARG001
) -> SupportedLanguagesResponse:
    """
    Get list of supported languages for translation.

    Returns all languages that can be used as source or target
    for document translation.
    """
    languages = [
        SupportedLanguageInfo(
            code=lang.value, name=LANGUAGE_NAMES.get(lang.value, lang.value)
        )
        for lang in SupportedLanguage
    ]
    return SupportedLanguagesResponse(languages=languages)
