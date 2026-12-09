"""Router dependencies for MVP feature flags.

Hidden sections respond 404 so their endpoints are unreachable while the
feature is off (e.g. no PII uploads while document translation is hidden).
"""

from collections.abc import Callable

from fastapi import HTTPException, status

from app.core.config import settings

_FLAGS: dict[str, str] = {
    "rental_journey": "FEATURE_RENTAL_JOURNEY_ENABLED",
    "documents": "FEATURE_DOCUMENTS_ENABLED",
    "contract_explainer": "FEATURE_CONTRACT_EXPLAINER_ENABLED",
    "professionals": "FEATURE_PROFESSIONALS_ENABLED",
}


def is_feature_enabled(feature: str) -> bool:
    """Return True when the named feature flag is on."""
    return bool(getattr(settings, _FLAGS[feature]))


def require_feature(feature: str) -> Callable[[], None]:
    """Build a dependency that 404s when ``feature`` is disabled."""
    if feature not in _FLAGS:
        raise ValueError(f"Unknown feature flag: {feature}")

    def _dependency() -> None:
        if not is_feature_enabled(feature):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="This feature is not available yet.",
            )

    return _dependency
