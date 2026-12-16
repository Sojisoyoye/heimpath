import logging
import warnings
from typing import Annotated, Any, Literal
from urllib.parse import urlparse

from pydantic import (
    AliasChoices,
    AnyUrl,
    BeforeValidator,
    EmailStr,
    Field,
    HttpUrl,
    PostgresDsn,
    computed_field,
    model_validator,
)
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing_extensions import Self

logger = logging.getLogger(__name__)


def parse_cors(v: Any) -> list[str] | str:
    if isinstance(v, str) and not v.startswith("["):
        return [i.strip() for i in v.split(",") if i.strip()]
    elif isinstance(v, list | str):
        return v
    raise ValueError(v)


def _is_staging_origin(origin: str) -> bool:
    """True for an origin whose host has a ``staging`` label (staging.heimpath.com)."""
    host = urlparse(origin).hostname or ""
    return "staging" in host.split(".")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        # Use top level .env file (one level above ./backend/)
        env_file="../.env",
        env_ignore_empty=True,
        extra="ignore",
    )
    API_V1_STR: str = "/api/v1"
    # Must be set explicitly — no default. Generate with: openssl rand -hex 32
    SECRET_KEY: str
    # Token expiration settings
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    REMEMBER_ME_EXPIRE_DAYS: int = 30
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    # Redis (token blacklist + rate limiting)
    REDIS_URL: str = "redis://localhost:6379"
    FRONTEND_HOST: str = "http://localhost:5173"
    ENVIRONMENT: Literal["local", "staging", "production"] = "local"
    # SameSite attribute for auth cookies. Production (heimpath.com <->
    # api.heimpath.com), staging (staging.heimpath.com <->
    # api.staging.heimpath.com), and local dev share a registrable domain so
    # "lax" works everywhere while blocking cross-site CSRF. Set
    # COOKIE_SAMESITE=none only for cross-site HTTPS preview deployments
    # (e.g. *.vercel.app talking to api.staging.heimpath.com).
    COOKIE_SAMESITE: Literal["lax", "strict", "none"] = "lax"

    @property
    def effective_cookie_samesite(self) -> Literal["lax", "strict", "none"]:
        """Effective SameSite attribute for auth cookies.

        Browsers reject SameSite=None without Secure, so local HTTP always
        uses "lax" regardless of COOKIE_SAMESITE.
        """
        if self.ENVIRONMENT == "local" and self.COOKIE_SAMESITE == "none":
            return "lax"
        return self.COOKIE_SAMESITE

    BACKEND_CORS_ORIGINS: Annotated[
        list[AnyUrl] | str, BeforeValidator(parse_cors)
    ] = []

    @computed_field  # type: ignore[prop-decorator]
    @property
    def all_cors_origins(self) -> list[str]:
        origins = [str(origin).rstrip("/") for origin in self.BACKEND_CORS_ORIGINS]
        if self.ENVIRONMENT == "production":
            # Production must never trust a staging frontend: the session
            # cookies are scoped to the shared parent domain, so a staging
            # origin could make credentialed calls to the production API.
            origins = [o for o in origins if not _is_staging_origin(o)]
        return origins + [self.FRONTEND_HOST]

    PROJECT_NAME: str
    SENTRY_DSN: HttpUrl | None = None
    POSTGRES_SERVER: str
    POSTGRES_PORT: int = 5432
    POSTGRES_USER: str
    POSTGRES_PASSWORD: str = ""
    POSTGRES_DB: str = ""
    # Set to false when connecting to a Postgres that has no TLS configured —
    # e.g. self-hosted Postgres on the Hetzner VPS, or a local dev Postgres.
    # Neon and any remote/cloud Postgres: keep true (default).
    DATABASE_USE_SSL: bool = True

    @computed_field  # type: ignore[prop-decorator]
    @property
    def SQLALCHEMY_DATABASE_URI(self) -> str:
        base_url = str(
            PostgresDsn.build(
                scheme="postgresql+psycopg",
                username=self.POSTGRES_USER,
                password=self.POSTGRES_PASSWORD,
                host=self.POSTGRES_SERVER,
                port=self.POSTGRES_PORT,
                path=self.POSTGRES_DB,
            )
        )
        if self.DATABASE_USE_SSL:
            base_url += "?sslmode=require"
        return base_url

    @computed_field  # type: ignore[prop-decorator]
    @property
    def ASYNC_DATABASE_URI(self) -> str:
        # asyncpg does not accept sslmode as a URL parameter — SSL is configured
        # via connect_args in database.py instead.
        return str(
            PostgresDsn.build(
                scheme="postgresql+asyncpg",
                username=self.POSTGRES_USER,
                password=self.POSTGRES_PASSWORD,
                host=self.POSTGRES_SERVER,
                port=self.POSTGRES_PORT,
                path=self.POSTGRES_DB,
            )
        )

    SMTP_TLS: bool = True
    SMTP_SSL: bool = False
    SMTP_PORT: int = 587
    SMTP_HOST: str | None = None
    SMTP_USER: str | None = None
    SMTP_PASSWORD: str | None = None
    EMAILS_FROM_EMAIL: EmailStr | None = None
    EMAILS_FROM_NAME: str | None = None

    @model_validator(mode="after")
    def _set_default_emails_from(self) -> Self:
        if not self.EMAILS_FROM_NAME:
            self.EMAILS_FROM_NAME = self.PROJECT_NAME
        return self

    # Resend (preferred when configured — resend.com, free tier 3k/month)
    RESEND_API_KEY: str | None = None

    # SendGrid (used when Resend is not configured)
    SENDGRID_API_KEY: str | None = None

    # Cloudflare Turnstile secret for the signup bot check. When set, both
    # signup routes need a valid token (X-Turnstile-Token header) before they
    # create an account or send an email. Unset (local, CI): no check.
    TURNSTILE_SECRET_KEY: str | None = None

    EMAIL_RESET_TOKEN_EXPIRE_HOURS: int = 1
    # Set-password link in the admin-created account email (no password sent).
    EMAIL_NEW_ACCOUNT_TOKEN_EXPIRE_HOURS: int = 24 * 7

    @computed_field  # type: ignore[prop-decorator]
    @property
    def emails_enabled(self) -> bool:
        return bool(
            (self.RESEND_API_KEY or self.SMTP_HOST or self.SENDGRID_API_KEY)
            and self.EMAILS_FROM_EMAIL
        )

    @computed_field  # type: ignore[prop-decorator]
    @property
    def resend_enabled(self) -> bool:
        return bool(self.RESEND_API_KEY)

    @computed_field  # type: ignore[prop-decorator]
    @property
    def sendgrid_enabled(self) -> bool:
        return bool(self.SENDGRID_API_KEY)

    EMAIL_TEST_USER: str = "test@example.com"
    FIRST_SUPERUSER: EmailStr
    FIRST_SUPERUSER_PASSWORD: str

    # Stripe configuration
    STRIPE_SECRET_KEY: str | None = None
    STRIPE_WEBHOOK_SECRET: str | None = None
    STRIPE_PREMIUM_PRICE_ID: str | None = None
    STRIPE_ENTERPRISE_PRICE_ID: str | None = None
    # The HeimPath Pass (task #312): one one-time EUR price in Stripe.
    # Legacy subscription price IDs above only serve grandfathered subscribers.
    STRIPE_PASS_PRICE_ID: str | None = None
    # Display price in EUR; must match the Stripe price (tax-inclusive).
    PASS_PRICE_EUR: int = 59
    # Months of access per purchase. 0 (or empty) = lifetime access.
    PASS_DURATION_MONTHS: int | None = 12
    # Days before a pass expires that the renewal reminder is sent.
    PASS_EXPIRY_REMINDER_DAYS: int = 14
    # Length of one "day" in the lead email sequence (#316), in minutes.
    # Lower it on staging to run the whole sequence in an hour or two.
    LEAD_DRIP_DAY_MINUTES: int = 1440
    # The pass price must use tax_behavior="inclusive" (EUR price incl. VAT).
    # Stripe Tax computes VAT at checkout. Must be activated in the Stripe
    # dashboard; set False as a §19 UStG Kleinunternehmer (no VAT on invoices).
    STRIPE_AUTOMATIC_TAX: bool = True
    # How prices are labelled. "inclusive": "incl. VAT" (VAT-registered, the
    # Stripe price must be tax_behavior=inclusive). "kleinunternehmer": no VAT
    # under §19 UStG (then also set STRIPE_AUTOMATIC_TAX=false).
    # TODO(founder): decide at launch. Frontend: VITE_VAT_MODE, same values.
    VAT_MODE: Literal["inclusive", "kleinunternehmer"] = "inclusive"
    # Seller details for the §312f(3) BGB order confirmation email.
    # TODO(founder): fill in before launch (same data as the Impressum).
    LEGAL_ENTITY_NAME: str = "[Company legal name to be added]"
    LEGAL_ENTITY_ADDRESS: str = "[Street address, Postal code City, Germany]"
    CONTACT_EMAIL: str = "support@heimpath.com"

    @computed_field  # type: ignore[prop-decorator]
    @property
    def stripe_enabled(self) -> bool:
        return bool(self.STRIPE_SECRET_KEY)

    @computed_field  # type: ignore[prop-decorator]
    @property
    def translator_enabled(self) -> bool:
        return self.llm_enabled

    # GrowthOS integration
    GROWTHOS_API_URL: str | None = None
    GROWTHOS_WEBHOOK_SECRET: str | None = None

    # LLM configuration for AI translation and analysis. Provider-neutral names
    # so the provider can change; the current client is Anthropic (Claude).
    # The legacy ANTHROPIC_* names are still read as a fallback.
    LLM_API_KEY: str | None = Field(
        default=None,
        validation_alias=AliasChoices("LLM_API_KEY", "ANTHROPIC_API_KEY"),
    )
    LLM_MODEL: str = Field(
        default="claude-sonnet-5-5",
        validation_alias=AliasChoices("LLM_MODEL", "ANTHROPIC_MODEL"),
    )
    LLM_MAX_TOKENS: int = Field(
        default=4096,
        validation_alias=AliasChoices("LLM_MAX_TOKENS", "ANTHROPIC_MAX_TOKENS"),
    )

    @computed_field  # type: ignore[prop-decorator]
    @property
    def llm_enabled(self) -> bool:
        return bool(self.LLM_API_KEY)

    # MVP feature flags — sections hidden at launch (default off).
    # Frontend mirrors these with VITE_FEATURE_*_ENABLED build-time vars.
    FEATURE_RENTAL_JOURNEY_ENABLED: bool = False
    FEATURE_DOCUMENTS_ENABLED: bool = False
    FEATURE_CONTRACT_EXPLAINER_ENABLED: bool = False
    FEATURE_PROFESSIONALS_ENABLED: bool = False

    # Free plan: saved property evaluations (any pass or paid plan = unlimited).
    # 0 = free accounts can run the calculator but saving needs a pass (#312).
    FREE_SAVED_EVALUATION_LIMIT: int = 0

    # Document upload settings
    UPLOAD_DIR: str = "./uploads/documents"
    MAX_FILE_SIZE_MB: int = 20
    MAX_PAGES_FREE: int = 10
    MAX_PAGES_PREMIUM: int = 20
    # GDPR: uploaded documents (file + translation) are deleted this many days
    # after upload. Keep in sync with frontend/src/common/constants/dataRetention.json.
    DOCUMENT_RETENTION_DAYS: int = Field(default=30, ge=1)

    # Translation model — use haiku for speed and cost efficiency
    TRANSLATION_MODEL: str = "claude-haiku-4-5-20251001"

    # Reliability settings
    TRANSLATION_CONFIDENCE_THRESHOLD: float = 0.70
    # Minimum fraction of pages/clauses that must be translated before the document
    # is allowed to reach COMPLETED status. If Claude returns fewer results than
    # submitted, the document is marked FAILED rather than silently accepted as
    # complete with missing pages.
    TRANSLATION_COVERAGE_THRESHOLD: float = 0.95
    # Quota: monthly character budget. Default 1,900,000 leaves a 5% buffer.
    TRANSLATION_QUOTA_LIMIT: int = 1_900_000
    TRANSLATION_QUOTA_ALERT_THRESHOLD: float = 0.80
    MAX_JSON_BODY_SIZE_BYTES: int = 1_048_576  # 1 MB
    DB_STATEMENT_TIMEOUT_MS: int = 10_000  # 10 seconds
    # Connections per worker process = pool size + overflow, for each engine
    # (sync and async). Keep (sync + async) * WEB_CONCURRENCY + Celery below
    # Postgres max_connections.
    DB_POOL_SIZE: int = 3
    DB_MAX_OVERFLOW: int = 5
    DB_ASYNC_POOL_SIZE: int = 3
    DB_ASYNC_MAX_OVERFLOW: int = 5
    POOL_EXHAUSTION_BACKOFF_SECONDS: int = 5
    REQUEST_TIMEOUT_SECONDS: int = 30  # default per-request wall-clock limit
    DOCUMENT_REQUEST_TIMEOUT_SECONDS: int = 120  # extended limit for upload/translation
    MARKET_DATA_MAX_AGE_DAYS: int = 30

    # Email settings
    # Set NOTIFICATION_EMAILS_ENABLED=false to suppress all non-essential emails
    # (notifications, weekly digest).  Forgot-password and email verification
    # emails are always sent regardless of this flag.
    NOTIFICATION_EMAILS_ENABLED: bool = True

    # Domain used to construct absolute backend URLs (e.g. avatar serving)
    DOMAIN: str = "localhost"

    @computed_field  # type: ignore[prop-decorator]
    @property
    def backend_url(self) -> str:
        """Absolute base URL for the backend API."""
        if self.ENVIRONMENT == "local":
            return "http://localhost:8000"
        return f"https://api.{self.DOMAIN}"

    def _check_default_secret(self, var_name: str, value: str | None) -> None:
        if not value and self.ENVIRONMENT != "local":
            raise ValueError(
                f"{var_name} must not be empty in {self.ENVIRONMENT}. "
                "Generate a secure value with: openssl rand -hex 32"
            )
        if value == "changethis":
            message = (
                f'The value of {var_name} is "changethis", '
                "for security, please change it, at least for deployments."
            )
            if self.ENVIRONMENT == "local":
                warnings.warn(message, stacklevel=1)
            else:
                raise ValueError(message)

    def _check_legal_entity(self) -> None:
        """Log an error outside local while the seller details are placeholders.

        They appear in every email footer and the order confirmation. Not
        raised, so deploys are not blocked until the founder fills them in.
        """
        if self.ENVIRONMENT == "local":
            return
        for var_name in ("LEGAL_ENTITY_NAME", "LEGAL_ENTITY_ADDRESS"):
            value = getattr(self, var_name).strip()
            if not value or value.startswith("["):
                logger.error(
                    "%s is not set (%r) in %s: emails and the order "
                    "confirmation show a placeholder instead of the seller.",
                    var_name,
                    value,
                    self.ENVIRONMENT,
                )

    @model_validator(mode="after")
    def _enforce_non_default_secrets(self) -> Self:
        self._check_default_secret("SECRET_KEY", self.SECRET_KEY)
        self._check_default_secret("POSTGRES_PASSWORD", self.POSTGRES_PASSWORD)
        self._check_default_secret(
            "FIRST_SUPERUSER_PASSWORD", self.FIRST_SUPERUSER_PASSWORD
        )
        self._check_legal_entity()

        return self


settings = Settings()  # type: ignore
