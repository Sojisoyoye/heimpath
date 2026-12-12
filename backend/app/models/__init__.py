"""SQLAlchemy ORM models and Pydantic schemas.

This module provides backward compatibility by re-exporting all models and schemas
from the legacy SQLModel-based models file, plus new SQLAlchemy models.

New Code:
- For new SQLAlchemy models, import from app.models.user
- For Pydantic schemas, import from app.schemas (once created)

Legacy Code:
- Existing imports from app.models continue to work
"""

from sqlmodel import SQLModel

from app._models_sqlmodel import (
    Message,
    NewPassword,
    SubscriptionTier,
    Token,
    TokenPayload,
    UpdatePassword,
    User,
    UserBase,
    UserCreate,
    UserPublic,
    UserRegister,
    UsersPublic,
    UserUpdate,
    UserUpdateMe,
)
from app.models.article import (
    Article,
    ArticleCategory,
    ArticleRating,
    ArticleStatus,
    DifficultyLevel,
)
from app.models.audit_log import AuditLog
from app.models.base import Base
from app.models.calculator import HiddenCostCalculation
from app.models.content_translation import ContentTranslation
from app.models.contract import ContractAnalysis
from app.models.document import (
    Document,
    DocumentStatus,
    DocumentTranslation,
    DocumentType,
)
from app.models.drip_enrollment import DripEnrollment
from app.models.feedback import Feedback, FeedbackCategory
from app.models.financing import FinancingAssessment
from app.models.glossary import GlossaryCategory, GlossaryTerm
from app.models.journey import (
    FinancingType,
    Journey,
    JourneyPhase,
    JourneyStep,
    JourneyTask,
    JourneyType,
    PropertyType,
    StepStatus,
)
from app.models.lead import Lead
from app.models.legal import (
    CourtRuling,
    Law,
    LawBookmark,
    LawCategory,
    LawJourneyStepLink,
    LawVersion,
    PropertyTypeApplicability,
    RelatedLaw,
    StateVariation,
)
from app.models.mietpreisbremse import MietspiegelEntry
from app.models.notification import (
    Notification,
    NotificationPreference,
    NotificationType,
)
from app.models.ownership_comparison import OwnershipComparison
from app.models.partner_click import PartnerClick
from app.models.pass_purchase import PassPurchase
from app.models.pass_redeem_code import PassRedeemCode
from app.models.portfolio import (
    PortfolioProperty,
    PortfolioTransaction,
    TransactionType,
)
from app.models.processed_webhook_event import ProcessedWebhookEvent
from app.models.professional import (
    ContactInquiry,
    Professional,
    ProfessionalReview,
    ProfessionalType,
)
from app.models.property_evaluation import PropertyEvaluation
from app.models.roi import ROICalculation
from app.models.testimonial import Testimonial
from app.models.user import User as UserV2
from app.models.viewing import PropertyViewing

__all__ = [
    # SQLModel base class (for Alembic)
    "SQLModel",
    # Legacy SQLModel exports (backward compatibility)
    "Message",
    "NewPassword",
    "Token",
    "TokenPayload",
    "UpdatePassword",
    "User",
    "UserBase",
    "UserCreate",
    "UserPublic",
    "UserRegister",
    "UsersPublic",
    "UserUpdate",
    "UserUpdateMe",
    # New SQLAlchemy models
    "Article",
    "AuditLog",
    "ArticleCategory",
    "ArticleRating",
    "ArticleStatus",
    "Base",
    "ContentTranslation",
    "DifficultyLevel",
    "Feedback",
    "FeedbackCategory",
    "FinancingAssessment",
    "GlossaryCategory",
    "GlossaryTerm",
    "HiddenCostCalculation",
    "MietspiegelEntry",
    "Notification",
    "NotificationPreference",
    "NotificationType",
    "OwnershipComparison",
    "PortfolioProperty",
    "PortfolioTransaction",
    "DripEnrollment",
    "Lead",
    "PartnerClick",
    "PassPurchase",
    "PassRedeemCode",
    "Testimonial",
    "ProcessedWebhookEvent",
    "TransactionType",
    "ContractAnalysis",
    "ContactInquiry",
    "Professional",
    "ProfessionalReview",
    "ProfessionalType",
    "PropertyEvaluation",
    "ROICalculation",
    "Document",
    "DocumentStatus",
    "DocumentTranslation",
    "DocumentType",
    "CourtRuling",
    "FinancingType",
    "Journey",
    "JourneyPhase",
    "JourneyStep",
    "JourneyTask",
    "JourneyType",
    "Law",
    "LawBookmark",
    "LawCategory",
    "LawJourneyStepLink",
    "LawVersion",
    "PropertyType",
    "PropertyTypeApplicability",
    "RelatedLaw",
    "StateVariation",
    "StepStatus",
    "SubscriptionTier",
    "UserV2",
    "PropertyViewing",
]
