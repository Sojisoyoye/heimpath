"""Dashboard Service.

Aggregates data across journeys, documents, calculations, and bookmarks
to produce the dashboard overview for a user.
"""

import time
import uuid
from datetime import datetime, timezone

from sqlmodel import Session, func, select

from app.models.calculator import HiddenCostCalculation
from app.models.document import Document
from app.models.financing import FinancingAssessment
from app.models.journey import JourneyType
from app.models.legal import Law, LawBookmark
from app.models.property_evaluation import PropertyEvaluation
from app.models.roi import ROICalculation
from app.schemas.dashboard import (
    ActivityItem,
    ActivityType,
    BookmarkedLawSummary,
    DashboardOverviewResponse,
    JourneyOverview,
    SavedCalculationSummary,
    SavedDocumentSummary,
)
from app.services import journey_service
from app.services.notification_i18n import activity_label

# (user_id_str, limit, language) -> (monotonic_timestamp, cached_items)
_timeline_cache: dict[tuple[str, int, str], tuple[float, list]] = {}
_TIMELINE_CACHE_TTL = 30  # seconds


def get_dashboard_overview(
    session: Session,
    user_id: uuid.UUID,
    language: str = "en",
) -> DashboardOverviewResponse:
    """Build the full dashboard overview for a user.

    Args:
        session: Database session.
        user_id: Authenticated user's UUID.
        language: Language for buying-plan step titles.

    Returns:
        DashboardOverviewResponse with aggregated data.
    """
    journey_overview = get_journey_overview(session, user_id, language)
    recent_docs = _get_recent_documents(session, user_id, limit=3)
    recent_calcs = _get_recent_calculations(session, user_id, limit=2)
    bookmarks = _get_recent_bookmarks(session, user_id, limit=3)
    activity = build_activity_timeline(session, user_id, limit=10, language=language)
    docs_this_month = _count_documents_this_month(session, user_id)
    total_calcs = _count_total_calculations(session, user_id)
    total_bookmarks = _count_total_bookmarks(session, user_id)
    total_evaluations = _count_property_evaluations(session, user_id)

    return DashboardOverviewResponse(
        journey=journey_overview,
        has_journey=journey_overview is not None,
        recent_documents=recent_docs,
        recent_calculations=recent_calcs,
        bookmarked_laws=bookmarks,
        recent_activity=activity,
        documents_translated_this_month=docs_this_month,
        total_calculations=total_calcs,
        total_bookmarks=total_bookmarks,
        total_property_evaluations=total_evaluations,
    )


def get_journey_overview(
    session: Session,
    user_id: uuid.UUID,
    language: str = "en",
) -> JourneyOverview | None:
    """Get the most recent active journey with progress info."""
    journeys = journey_service.get_user_journeys(session, user_id, active_only=True)
    if not journeys:
        return None

    journey = journeys[0]  # Most recent active journey
    progress = journey_service.get_progress(session, journey)
    next_step = journey_service.get_next_step(session, journey)

    days_to_target = _compute_days_to_target(journey.target_purchase_date)
    estimated_total_cost = _get_estimated_total_cost(session, user_id)

    return JourneyOverview(
        id=journey.id,
        title=journey.title,
        journey_type=_journey_type_value(journey.journey_type),
        current_phase=progress["current_phase"],
        current_step_number=progress["current_step_number"],
        progress_percentage=progress["progress_percentage"],
        completed_steps=progress["completed_steps"],
        total_steps=progress["total_steps"],
        estimated_days_remaining=progress["estimated_days_remaining"],
        total_estimated_days=progress["total_estimated_days"],
        started_at=journey.started_at,
        next_step_title=journey_service.localize_step(next_step, journey, language)[0]
        if next_step
        else None,
        next_step_id=next_step.id if next_step else None,
        # Only phases this journey actually has (rental vs buying)
        phases={k: v for k, v in progress["phases"].items() if v["total"] > 0},
        budget_euros=journey.budget_euros,
        target_purchase_date=journey.target_purchase_date,
        days_to_target=days_to_target,
        estimated_total_cost=estimated_total_cost,
    )


def _journey_type_value(journey_type: object) -> str:
    """Normalise a journey type (enum or str) to its string value."""
    if isinstance(journey_type, JourneyType):
        return journey_type.value
    if isinstance(journey_type, str) and journey_type:
        return journey_type
    return JourneyType.BUYING.value


def _compute_days_to_target(
    target_purchase_date: datetime | None,
) -> int | None:
    """Compute days remaining until the target purchase date."""
    if target_purchase_date is None:
        return None
    now = datetime.now(timezone.utc)
    target = (
        target_purchase_date.replace(tzinfo=timezone.utc)
        if target_purchase_date.tzinfo is None
        else target_purchase_date
    )
    delta = (target - now).days
    return max(delta, 0)


def _get_estimated_total_cost(
    session: Session,
    user_id: uuid.UUID,
) -> float | None:
    """Get the total cost of ownership from the user's most recent hidden cost calculation."""
    statement = (
        select(HiddenCostCalculation.total_cost_of_ownership)
        .where(HiddenCostCalculation.user_id == user_id)
        .order_by(HiddenCostCalculation.created_at.desc())
        .limit(1)
    )
    result = session.exec(statement).first()
    return result


def _get_recent_documents(
    session: Session,
    user_id: uuid.UUID,
    limit: int = 3,
) -> list[SavedDocumentSummary]:
    """Get most recent documents for the user."""
    statement = (
        select(Document)
        .where(Document.user_id == user_id)
        .order_by(Document.created_at.desc())
        .limit(limit)
    )
    documents = list(session.exec(statement).all())
    return [
        SavedDocumentSummary(
            id=doc.id,
            original_filename=doc.original_filename,
            document_type=doc.document_type,
            status=doc.status,
            created_at=doc.created_at,
        )
        for doc in documents
    ]


def _get_recent_calculations(
    session: Session,
    user_id: uuid.UUID,
    limit: int = 2,
) -> list[SavedCalculationSummary]:
    """Get most recent calculations across all calculator types."""
    calcs: list[SavedCalculationSummary] = []

    # Hidden cost calculations
    hc_stmt = (
        select(HiddenCostCalculation)
        .where(HiddenCostCalculation.user_id == user_id)
        .order_by(HiddenCostCalculation.created_at.desc())
        .limit(limit)
    )
    for calc in session.exec(hc_stmt).all():
        calcs.append(
            SavedCalculationSummary(
                id=calc.id,
                name=calc.name,
                calculator_type="hidden_costs",
                headline_value=f"\u20ac{calc.total_cost_of_ownership:,.0f}",
                created_at=calc.created_at,
            )
        )

    # ROI calculations
    roi_stmt = (
        select(ROICalculation)
        .where(ROICalculation.user_id == user_id)
        .order_by(ROICalculation.created_at.desc())
        .limit(limit)
    )
    for calc in session.exec(roi_stmt).all():
        calcs.append(
            SavedCalculationSummary(
                id=calc.id,
                name=calc.name,
                calculator_type="roi",
                headline_value=f"{calc.cash_on_cash_return:.1f}% CoC",
                created_at=calc.created_at,
            )
        )

    # Financing assessments
    fin_stmt = (
        select(FinancingAssessment)
        .where(FinancingAssessment.user_id == user_id)
        .order_by(FinancingAssessment.created_at.desc())
        .limit(limit)
    )
    for calc in session.exec(fin_stmt).all():
        calcs.append(
            SavedCalculationSummary(
                id=calc.id,
                name=calc.name,
                calculator_type="financing",
                headline_value=calc.likelihood_label,
                created_at=calc.created_at,
            )
        )

    # Sort by created_at descending, take limit
    calcs.sort(key=lambda c: c.created_at, reverse=True)
    return calcs[:limit]


def _get_recent_bookmarks(
    session: Session,
    user_id: uuid.UUID,
    limit: int = 3,
) -> list[BookmarkedLawSummary]:
    """Get most recent law bookmarks with law details."""
    statement = (
        select(LawBookmark, Law)
        .join(Law, LawBookmark.law_id == Law.id)
        .where(LawBookmark.user_id == user_id)
        .order_by(LawBookmark.created_at.desc())
        .limit(limit)
    )
    results = session.exec(statement).all()
    return [
        BookmarkedLawSummary(
            id=bookmark.id,
            citation=law.citation,
            title_en=law.title_en,
            category=law.category,
            bookmarked_at=bookmark.created_at,
        )
        for bookmark, law in results
    ]


def build_activity_timeline(
    session: Session,
    user_id: uuid.UUID,
    limit: int = 10,
    language: str = "en",
) -> list[ActivityItem]:
    """Merge recent activity from all tables into a unified timeline."""
    from app.models.journey import Journey, JourneyStep, StepStatus

    cache_key = (str(user_id), limit, language)
    now_mono = time.monotonic()
    cached = _timeline_cache.get(cache_key)
    if cached is not None and now_mono - cached[0] < _TIMELINE_CACHE_TTL:
        return list(cached[1])  # return a copy so callers cannot corrupt the cache

    items: list[ActivityItem] = []

    # Journey starts
    j_stmt = (
        select(Journey)
        .where(Journey.user_id == user_id, Journey.started_at.isnot(None))
        .order_by(Journey.started_at.desc())
        .limit(limit)
    )
    for j in session.exec(j_stmt).all():
        items.append(
            ActivityItem(
                activity_type=ActivityType.JOURNEY_STARTED,
                title=activity_label("journey_started", language),
                description=j.title,
                entity_id=j.id,
                timestamp=j.started_at,
            )
        )

    # Completed steps
    cs_stmt = (
        select(JourneyStep, Journey)
        .join(Journey, JourneyStep.journey_id == Journey.id)
        .where(
            Journey.user_id == user_id,
            JourneyStep.status == StepStatus.COMPLETED,
            JourneyStep.completed_at.isnot(None),
        )
        .order_by(JourneyStep.completed_at.desc())
        .limit(limit)
    )
    for step, journey in session.exec(cs_stmt).all():
        items.append(
            ActivityItem(
                activity_type=ActivityType.STEP_COMPLETED,
                title=activity_label("step_completed", language),
                description=journey_service.localize_step(step, journey, language)[0],
                entity_id=step.id,
                timestamp=step.completed_at,
            )
        )

    # Document uploads
    doc_stmt = (
        select(Document)
        .where(Document.user_id == user_id)
        .order_by(Document.created_at.desc())
        .limit(limit)
    )
    for doc in session.exec(doc_stmt).all():
        items.append(
            ActivityItem(
                activity_type=ActivityType.DOCUMENT_UPLOADED,
                title=activity_label("document_uploaded", language),
                description=doc.original_filename,
                entity_id=doc.id,
                timestamp=doc.created_at,
            )
        )

    # Hidden cost calculations
    hc_stmt = (
        select(HiddenCostCalculation)
        .where(HiddenCostCalculation.user_id == user_id)
        .order_by(HiddenCostCalculation.created_at.desc())
        .limit(limit)
    )
    for calc in session.exec(hc_stmt).all():
        items.append(
            ActivityItem(
                activity_type=ActivityType.CALCULATION_SAVED,
                title=activity_label("calculation_saved", language),
                description=calc.name
                or activity_label("calculation_saved_default", language),
                entity_id=calc.id,
                timestamp=calc.created_at,
            )
        )

    # ROI calculations
    roi_stmt = (
        select(ROICalculation)
        .where(ROICalculation.user_id == user_id)
        .order_by(ROICalculation.created_at.desc())
        .limit(limit)
    )
    for calc in session.exec(roi_stmt).all():
        items.append(
            ActivityItem(
                activity_type=ActivityType.ROI_CALCULATED,
                title=activity_label("roi_calculated", language),
                description=calc.name
                or activity_label("roi_calculated_default", language),
                entity_id=calc.id,
                timestamp=calc.created_at,
            )
        )

    # Financing assessments
    fin_stmt = (
        select(FinancingAssessment)
        .where(FinancingAssessment.user_id == user_id)
        .order_by(FinancingAssessment.created_at.desc())
        .limit(limit)
    )
    for calc in session.exec(fin_stmt).all():
        items.append(
            ActivityItem(
                activity_type=ActivityType.FINANCING_ASSESSED,
                title=activity_label("financing_assessed", language),
                description=calc.name
                or activity_label("financing_assessed_default", language),
                entity_id=calc.id,
                timestamp=calc.created_at,
            )
        )

    # Law bookmarks
    bk_stmt = (
        select(LawBookmark, Law)
        .join(Law, LawBookmark.law_id == Law.id)
        .where(LawBookmark.user_id == user_id)
        .order_by(LawBookmark.created_at.desc())
        .limit(limit)
    )
    for bookmark, law in session.exec(bk_stmt).all():
        items.append(
            ActivityItem(
                activity_type=ActivityType.LAW_BOOKMARKED,
                title=activity_label("law_bookmarked", language),
                description=f"{law.citation} — {_law_title(law, language)}",
                entity_id=bookmark.id,
                timestamp=bookmark.created_at,
            )
        )

    # Sort all items by timestamp descending and take the limit
    items.sort(key=lambda i: i.timestamp, reverse=True)
    result = items[:limit]

    # Evict expired entries before writing to prevent unbounded growth
    expired_keys = [
        k
        for k, (ts, _) in _timeline_cache.items()
        if now_mono - ts >= _TIMELINE_CACHE_TTL
    ]
    for k in expired_keys:
        del _timeline_cache[k]

    _timeline_cache[cache_key] = (now_mono, result)
    return list(result)  # return a copy so callers cannot corrupt the cache


def _law_title(law: Law, language: str) -> str:
    """A law's title for the activity feed: the German original in German."""
    if language == "de" and law.title_de:
        return str(law.title_de)
    return str(law.title_en)


def _count_documents_this_month(
    session: Session,
    user_id: uuid.UUID,
) -> int:
    """Count documents uploaded since the first of this month."""
    now = datetime.now(timezone.utc)
    first_of_month = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    statement = select(func.count()).where(
        Document.user_id == user_id,
        Document.created_at >= first_of_month,
    )
    return session.exec(statement).one()


def _count_total_calculations(
    session: Session,
    user_id: uuid.UUID,
) -> int:
    """Count total calculations across all calculator types in one round-trip."""
    hc_sub = (
        select(func.count())
        .where(HiddenCostCalculation.user_id == user_id)
        .scalar_subquery()
    )
    roi_sub = (
        select(func.count()).where(ROICalculation.user_id == user_id).scalar_subquery()
    )
    fin_sub = (
        select(func.count())
        .where(FinancingAssessment.user_id == user_id)
        .scalar_subquery()
    )
    return int(session.exec(select(hc_sub + roi_sub + fin_sub)).one())


def _count_property_evaluations(
    session: Session,
    user_id: uuid.UUID,
) -> int:
    """Count saved property evaluations for the user."""
    statement = select(func.count()).where(PropertyEvaluation.user_id == user_id)
    return int(session.exec(statement).one())


def _count_total_bookmarks(
    session: Session,
    user_id: uuid.UUID,
) -> int:
    """Count total law bookmarks for the user."""
    statement = select(func.count()).where(LawBookmark.user_id == user_id)
    return session.exec(statement).one()
