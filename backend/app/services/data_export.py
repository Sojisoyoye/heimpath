"""Personal data for the GDPR export (Art. 15 and 20).

Journeys (with their steps and tasks) and property viewings with their notes
and checklists. These stay exportable without a pass (task #312).
"""

import uuid
from typing import Any

from fastapi.encoders import jsonable_encoder
from sqlalchemy import inspect as sa_inspect
from sqlalchemy.orm import selectinload
from sqlmodel import Session, select

from app.models.journey import Journey, JourneyStep
from app.models.viewing import PropertyViewing


def _columns(obj: Any, exclude: frozenset[str] = frozenset()) -> dict[str, Any]:
    """Column values of an ORM row as JSON-safe data."""
    mapper = sa_inspect(obj).mapper
    data = {
        attr.key: getattr(obj, attr.key)
        for attr in mapper.column_attrs
        if attr.key not in exclude
    }
    return jsonable_encoder(data)


def export_journeys(session: Session, user_id: uuid.UUID) -> list[dict[str, Any]]:
    """Every journey of the user, with steps and tasks."""
    journeys = session.exec(
        select(Journey)
        .where(Journey.user_id == user_id)
        .options(selectinload(Journey.steps).selectinload(JourneyStep.tasks))
        .order_by(Journey.created_at)
    ).all()
    exported = []
    for journey in journeys:
        data = _columns(journey, frozenset({"user_id"}))
        data["steps"] = [
            {
                **_columns(step, frozenset({"journey_id"})),
                "tasks": [
                    _columns(task, frozenset({"step_id"}))
                    for task in sorted(step.tasks, key=lambda t: t.order)
                ],
            }
            for step in sorted(journey.steps, key=lambda s: s.step_number)
        ]
        exported.append(data)
    return exported


def export_viewings(session: Session, user_id: uuid.UUID) -> list[dict[str, Any]]:
    """Every property viewing of the user, with notes and checklist."""
    viewings = session.exec(
        select(PropertyViewing)
        .where(PropertyViewing.user_id == user_id)
        .order_by(PropertyViewing.created_at)
    ).all()
    return [_columns(v, frozenset({"user_id"})) for v in viewings]
