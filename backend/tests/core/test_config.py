"""Tests for Settings validation in app.core.config."""

import pytest
from pydantic import ValidationError

from app.core.config import Settings


def _base_settings_kwargs() -> dict:
    """Minimal kwargs required to instantiate Settings without reading .env."""
    return {
        "PROJECT_NAME": "test",
        "POSTGRES_SERVER": "localhost",
        "POSTGRES_USER": "test",
        "POSTGRES_PASSWORD": "test",
        "POSTGRES_DB": "test",
        "FIRST_SUPERUSER": "admin@example.com",
        "FIRST_SUPERUSER_PASSWORD": "test",
        "SECRET_KEY": "test-secret",
    }


# ── SECRET_KEY validation ──────────────────────────────────────────────────


def test_secret_key_changethis_raises_in_production() -> None:
    """SECRET_KEY='changethis' must raise ValueError in production."""
    kwargs = {**_base_settings_kwargs(), "SECRET_KEY": "changethis"}
    with pytest.raises(ValueError, match="changethis"):
        Settings(
            **kwargs,
            ENVIRONMENT="production",
            _env_file=None,
        )


def test_secret_key_changethis_warns_in_local(recwarn: pytest.WarningsRecorder) -> None:
    """SECRET_KEY='changethis' emits a warning in local environment."""
    kwargs = {**_base_settings_kwargs(), "SECRET_KEY": "changethis"}
    Settings(**kwargs, ENVIRONMENT="local", _env_file=None)
    assert any("changethis" in str(w.message) for w in recwarn.list)


def test_postgres_password_empty_raises_in_production() -> None:
    """POSTGRES_PASSWORD='' must raise ValueError in production."""
    kwargs = {**_base_settings_kwargs(), "POSTGRES_PASSWORD": ""}
    with pytest.raises(ValueError, match="must not be empty"):
        Settings(
            **kwargs,
            ENVIRONMENT="production",
            _env_file=None,
        )


def test_postgres_password_empty_allowed_in_local() -> None:
    """POSTGRES_PASSWORD='' is permitted in local (passwordless Docker DB)."""
    kwargs = {**_base_settings_kwargs(), "POSTGRES_PASSWORD": ""}
    s = Settings(**kwargs, ENVIRONMENT="local", _env_file=None)
    assert s.POSTGRES_PASSWORD == ""


# ── SECRET_KEY missing ─────────────────────────────────────────────────────


def test_secret_key_missing_raises_validation_error(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Omitting SECRET_KEY entirely must raise ValidationError at startup."""
    monkeypatch.delenv("SECRET_KEY", raising=False)
    kwargs = {k: v for k, v in _base_settings_kwargs().items() if k != "SECRET_KEY"}
    with pytest.raises(ValidationError):
        Settings(**kwargs, ENVIRONMENT="local", _env_file=None)


# ── DATABASE_USE_SSL ───────────────────────────────────────────────────────


def test_database_use_ssl_true_appends_sslmode() -> None:
    """DATABASE_USE_SSL=True must append ?sslmode=require to SQLALCHEMY_DATABASE_URI."""
    s = Settings(**_base_settings_kwargs(), DATABASE_USE_SSL=True, _env_file=None)
    assert "sslmode=require" in s.SQLALCHEMY_DATABASE_URI


def test_database_use_ssl_false_omits_sslmode() -> None:
    """DATABASE_USE_SSL=False must not include sslmode in SQLALCHEMY_DATABASE_URI."""
    s = Settings(**_base_settings_kwargs(), DATABASE_USE_SSL=False, _env_file=None)
    assert "sslmode" not in s.SQLALCHEMY_DATABASE_URI


def test_database_use_ssl_default_is_true() -> None:
    """DATABASE_USE_SSL defaults to True — SSL on unless explicitly disabled."""
    s = Settings(**_base_settings_kwargs(), _env_file=None)
    assert s.DATABASE_USE_SSL is True
    assert "sslmode=require" in s.SQLALCHEMY_DATABASE_URI


# ── LLM provider settings ──────────────────────────────────────────────────


def test_llm_api_key_read_from_env(monkeypatch: pytest.MonkeyPatch) -> None:
    """LLM_API_KEY enables AI features under its provider-neutral name."""
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    monkeypatch.setenv("LLM_API_KEY", "llm-key")
    settings = Settings(_env_file=None, **_base_settings_kwargs())  # type: ignore[call-arg]
    assert settings.LLM_API_KEY == "llm-key"
    assert settings.llm_enabled is True
    assert settings.translator_enabled is True


def test_legacy_anthropic_env_names_still_work(monkeypatch: pytest.MonkeyPatch) -> None:
    """Deployments that still set ANTHROPIC_* keep working after the rename."""
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    monkeypatch.delenv("LLM_MODEL", raising=False)
    monkeypatch.setenv("ANTHROPIC_API_KEY", "legacy-key")
    monkeypatch.setenv("ANTHROPIC_MODEL", "legacy-model")
    settings = Settings(_env_file=None, **_base_settings_kwargs())  # type: ignore[call-arg]
    assert settings.LLM_API_KEY == "legacy-key"
    assert settings.LLM_MODEL == "legacy-model"


def test_llm_api_key_takes_precedence_over_legacy_name(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("LLM_API_KEY", "new-key")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "legacy-key")
    settings = Settings(_env_file=None, **_base_settings_kwargs())  # type: ignore[call-arg]
    assert settings.LLM_API_KEY == "new-key"


def test_llm_disabled_without_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    settings = Settings(_env_file=None, **_base_settings_kwargs())  # type: ignore[call-arg]
    assert settings.llm_enabled is False


# ── LEGAL_ENTITY_* placeholders ───────────────────────────────────────────


@pytest.mark.parametrize("environment", ["staging", "production"])
def test_legal_entity_placeholder_logs_an_error_outside_local(
    environment: str, caplog: pytest.LogCaptureFixture
) -> None:
    """Placeholders log an error but never block startup (founder fills them in)."""
    with caplog.at_level("ERROR", logger="app.core.config"):
        Settings(**_base_settings_kwargs(), ENVIRONMENT=environment, _env_file=None)
    messages = [r.getMessage() for r in caplog.records if r.levelname == "ERROR"]
    assert any("LEGAL_ENTITY_NAME" in m for m in messages)
    assert any("LEGAL_ENTITY_ADDRESS" in m for m in messages)


def test_legal_entity_filled_in_logs_nothing(caplog: pytest.LogCaptureFixture) -> None:
    kwargs = {
        **_base_settings_kwargs(),
        "LEGAL_ENTITY_NAME": "HeimPath GmbH",
        "LEGAL_ENTITY_ADDRESS": "Musterstraße 1, 10115 Berlin, Germany",
    }
    with caplog.at_level("ERROR", logger="app.core.config"):
        Settings(**kwargs, ENVIRONMENT="staging", _env_file=None)
    assert not [r for r in caplog.records if "LEGAL_ENTITY" in r.getMessage()]


def test_legal_entity_placeholder_is_quiet_in_local(
    caplog: pytest.LogCaptureFixture,
) -> None:
    with caplog.at_level("ERROR", logger="app.core.config"):
        Settings(**_base_settings_kwargs(), ENVIRONMENT="local", _env_file=None)
    assert not [r for r in caplog.records if "LEGAL_ENTITY" in r.getMessage()]


# ── CORS origins ───────────────────────────────────────────────────────────

_CORS = "https://heimpath.com,https://www.heimpath.com,https://staging.heimpath.com"


def test_production_cors_drops_staging_origins() -> None:
    """Production never trusts a staging frontend, even if .env lists it."""
    s = Settings(
        **_base_settings_kwargs(),
        ENVIRONMENT="production",
        BACKEND_CORS_ORIGINS=_CORS,
        FRONTEND_HOST="https://heimpath.com",
        _env_file=None,
    )
    assert s.all_cors_origins == [
        "https://heimpath.com",
        "https://www.heimpath.com",
        "https://heimpath.com",
    ]


def test_staging_cors_keeps_staging_origins() -> None:
    s = Settings(
        **_base_settings_kwargs(),
        ENVIRONMENT="staging",
        BACKEND_CORS_ORIGINS="https://staging.heimpath.com",
        FRONTEND_HOST="https://staging.heimpath.com",
        _env_file=None,
    )
    assert "https://staging.heimpath.com" in s.all_cors_origins
