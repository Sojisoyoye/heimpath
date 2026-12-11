"""Tests for Journey API endpoints."""

import uuid

from fastapi.testclient import TestClient
from sqlmodel import Session

from app import crud
from app.core.config import settings
from app.models import UserCreate
from tests.utils.utils import random_email, random_lower_string


def get_auth_headers(client: TestClient, db: Session) -> tuple[dict[str, str], str]:
    """Create a user and return auth headers and user email."""
    username = random_email()
    password = random_lower_string()
    user_in = UserCreate(email=username, password=password)
    user = crud.create_user(session=db, user_create=user_in)
    # Journeys are a pass feature (#312).
    user.pass_code = "buyer"
    db.add(user)
    db.commit()

    login_data = {"username": username, "password": password}
    r = client.post(f"{settings.API_V1_STR}/login/access-token", data=login_data)
    tokens = r.json()
    headers = {"Authorization": f"Bearer {tokens['access_token']}"}
    return headers, username


def create_journey(client: TestClient, headers: dict[str, str]) -> dict:
    """Helper to create a journey."""
    journey_data = {
        "title": "Test Property Journey",
        "questionnaire": {
            "property_type": "apartment",
            "property_location": "BE",
            "financing_type": "mortgage",
            "is_first_time_buyer": True,
            "has_german_residency": True,
            "budget_euros": 300000,
        },
    }
    r = client.post(
        f"{settings.API_V1_STR}/journeys/",
        headers=headers,
        json=journey_data,
    )
    return r.json()


def test_create_journey(client: TestClient, db: Session) -> None:
    """Test creating a new journey."""
    headers, _ = get_auth_headers(client, db)

    journey_data = {
        "title": "My Berlin Apartment Journey",
        "questionnaire": {
            "property_type": "apartment",
            "property_location": "BE",
            "financing_type": "mortgage",
            "is_first_time_buyer": True,
            "has_german_residency": True,
            "budget_euros": 350000,
            "target_purchase_date": "2026-12-31T00:00:00Z",
        },
    }

    r = client.post(
        f"{settings.API_V1_STR}/journeys/",
        headers=headers,
        json=journey_data,
    )

    assert r.status_code == 201
    data = r.json()
    assert data["title"] == "My Berlin Apartment Journey"
    assert data["property_type"] == "apartment"
    assert data["property_location"] == "BE"
    assert data["financing_type"] == "mortgage"
    assert data["is_first_time_buyer"] is True
    assert data["budget_euros"] == 350000
    assert len(data["steps"]) > 0
    assert data["current_step_number"] == 1
    assert data["current_phase"] == "research"


def test_create_journey_unauthenticated(client: TestClient) -> None:
    """Test that unauthenticated users cannot create journeys."""
    journey_data = {
        "title": "Test Journey",
        "questionnaire": {
            "property_type": "apartment",
            "property_location": "BE",
            "financing_type": "cash",
            "is_first_time_buyer": True,
            "has_german_residency": True,
        },
    }

    r = client.post(f"{settings.API_V1_STR}/journeys/", json=journey_data)
    assert r.status_code == 401


def test_create_journey_cash_buyer_gets_funds_step(
    client: TestClient, db: Session
) -> None:
    """Cash buyers get "Get your funds ready" instead of the financing step."""
    headers, _ = get_auth_headers(client, db)

    journey_data = {
        "title": "Cash Purchase Journey",
        "questionnaire": {
            "property_type": "house",
            "property_location": "BY",
            "financing_type": "cash",
            "budget_euros": 500000,
        },
    }

    r = client.post(
        f"{settings.API_V1_STR}/journeys/",
        headers=headers,
        json=journey_data,
    )

    assert r.status_code == 201
    data = r.json()
    step_titles = [step["title"] for step in data["steps"]]
    assert "Get your funds ready" in step_titles
    assert "Get your financing ready" not in step_titles
    # Houses read "property", not "apartment"
    assert "Find and evaluate a property" in step_titles
    assert len(step_titles) == 7


def test_create_journey_mortgage_buyer_gets_financing_step(
    client: TestClient, db: Session
) -> None:
    """Mortgage buyers get the financing step and the loan-offer task."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey(client, headers)  # default is mortgage

    step_titles = [step["title"] for step in journey["steps"]]
    assert "Get your financing ready" in step_titles
    assert "Get your funds ready" not in step_titles

    r = client.get(f"{settings.API_V1_STR}/journeys/{journey['id']}", headers=headers)
    notary_step = next(
        s for s in r.json()["steps"] if s["content_key"] == "notary_contract"
    )
    task_titles = [t["title"] for t in notary_step["tasks"]]
    assert "Get the binding loan offer before you sign" in task_titles


def test_list_journeys(client: TestClient, db: Session) -> None:
    """Test listing user's journeys."""
    headers, _ = get_auth_headers(client, db)

    # Create a journey first
    create_journey(client, headers)

    r = client.get(f"{settings.API_V1_STR}/journeys/", headers=headers)

    assert r.status_code == 200
    data = r.json()
    assert data["count"] >= 1
    assert len(data["data"]) >= 1


def test_get_journey_details(client: TestClient, db: Session) -> None:
    """Test getting journey with full details."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey(client, headers)
    journey_id = journey["id"]

    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)

    assert r.status_code == 200
    data = r.json()
    assert data["id"] == journey_id
    assert len(data["steps"]) > 0
    # Each step should have tasks
    first_step = data["steps"][0]
    assert "tasks" in first_step
    assert len(first_step["tasks"]) > 0


def test_get_journey_not_found(client: TestClient, db: Session) -> None:
    """Test getting non-existent journey."""
    headers, _ = get_auth_headers(client, db)
    fake_id = str(uuid.uuid4())

    r = client.get(f"{settings.API_V1_STR}/journeys/{fake_id}", headers=headers)

    assert r.status_code == 404
    assert "not found" in r.json()["detail"].lower()


def test_get_journey_progress(client: TestClient, db: Session) -> None:
    """Test getting journey progress."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey(client, headers)
    journey_id = journey["id"]

    r = client.get(
        f"{settings.API_V1_STR}/journeys/{journey_id}/progress",
        headers=headers,
    )

    assert r.status_code == 200
    data = r.json()
    assert data["journey_id"] == journey_id
    assert data["total_steps"] > 0
    assert data["completed_steps"] == 0
    assert data["progress_percentage"] == 0
    assert "phases" in data
    assert "research" in data["phases"]


def test_get_next_step(client: TestClient, db: Session) -> None:
    """Test getting next recommended step."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey(client, headers)
    journey_id = journey["id"]

    r = client.get(
        f"{settings.API_V1_STR}/journeys/{journey_id}/next-step",
        headers=headers,
    )

    assert r.status_code == 200
    data = r.json()
    assert data["has_next"] is True
    assert data["step"] is not None
    assert data["step"]["step_number"] == 1
    assert "tasks" in data["step"]


def test_update_step_status(client: TestClient, db: Session) -> None:
    """Test updating step status."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey(client, headers)
    journey_id = journey["id"]

    # Get journey details to get step ID
    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    first_step_id = r.json()["steps"][0]["id"]

    # Update to in_progress
    r = client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/steps/{first_step_id}",
        headers=headers,
        json={"status": "in_progress"},
    )

    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "in_progress"
    assert data["started_at"] is not None


def test_update_step_to_completed(client: TestClient, db: Session) -> None:
    """Test completing a step."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey(client, headers)
    journey_id = journey["id"]

    # Get journey details to get step ID
    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    first_step_id = r.json()["steps"][0]["id"]

    # Complete the step
    r = client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/steps/{first_step_id}",
        headers=headers,
        json={"status": "completed"},
    )

    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "completed"
    assert data["completed_at"] is not None


def test_update_task_status(client: TestClient, db: Session) -> None:
    """Test updating task completion status."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey(client, headers)
    journey_id = journey["id"]

    # Get journey details
    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    journey_data = r.json()
    first_step_id = journey_data["steps"][0]["id"]
    first_task_id = journey_data["steps"][0]["tasks"][0]["id"]

    # Mark task as completed
    r = client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/steps/{first_step_id}/tasks/{first_task_id}",
        headers=headers,
        json={"is_completed": True},
    )

    assert r.status_code == 200
    data = r.json()
    assert data["is_completed"] is True
    assert data["completed_at"] is not None


def test_update_journey_metadata(client: TestClient, db: Session) -> None:
    """Test updating journey title and target date."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey(client, headers)
    journey_id = journey["id"]

    r = client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}",
        headers=headers,
        json={
            "title": "Updated Journey Title",
            "target_purchase_date": "2027-06-30T00:00:00Z",
        },
    )

    assert r.status_code == 200
    data = r.json()
    assert data["title"] == "Updated Journey Title"


def test_delete_journey(client: TestClient, db: Session) -> None:
    """Test soft deleting a journey."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey(client, headers)
    journey_id = journey["id"]

    r = client.delete(
        f"{settings.API_V1_STR}/journeys/{journey_id}",
        headers=headers,
    )

    assert r.status_code == 204

    # Journey should not appear in active list
    r = client.get(f"{settings.API_V1_STR}/journeys/", headers=headers)
    journey_ids = [j["id"] for j in r.json()["data"]]
    assert journey_id not in journey_ids


def test_cannot_access_other_users_journey(client: TestClient, db: Session) -> None:
    """Test that users cannot access other users' journeys."""
    # Create journey as user 1
    headers1, _ = get_auth_headers(client, db)
    journey = create_journey(client, headers1)
    journey_id = journey["id"]

    # Try to access as user 2
    headers2, _ = get_auth_headers(client, db)
    r = client.get(
        f"{settings.API_V1_STR}/journeys/{journey_id}",
        headers=headers2,
    )

    assert r.status_code == 404


def test_create_journey_with_three_quick_start_answers(
    client: TestClient, db: Session
) -> None:
    """The v3 quick start sends only use, location and budget."""
    headers, _ = get_auth_headers(client, db)

    r = client.post(
        f"{settings.API_V1_STR}/journeys/",
        headers=headers,
        json={
            "questionnaire": {
                "property_use": "live_in",
                "property_location": "BE",
                "preferred_area": "Kreuzberg",
                "budget_euros": 300000,
            }
        },
    )

    assert r.status_code == 201
    data = r.json()
    assert data["journey_version"] == 3
    assert data["title"] == "My Property Journey"
    assert data["property_type"] == "apartment"
    assert data["financing_type"] == "mortgage"
    assert data["target_purchase_date"] is None
    assert data["has_german_residency"] is False
    assert data["property_goals"]["preferred_area"] == "Kreuzberg"
    assert data["total_steps"] == 7
    assert [s["title"] for s in data["steps"]] == [
        "Know your total cost",
        "Get your financing ready",
        "Find and evaluate an apartment",
        "Check the paperwork and make an offer",
        "Review the contract and sign at the notary",
        "Pay the tax and the purchase price",
        "Get the keys and register",
    ]

    detail = client.get(
        f"{settings.API_V1_STR}/journeys/{data['id']}", headers=headers
    ).json()
    assert detail["journey_version"] == 3
    assert detail["journey_type"] == "buying"
    cost_step = detail["steps"][0]
    assert cost_step["estimated_costs"]["total_estimated"]
    assert "Berlin" in cost_step["tasks"][0]["description"]


def test_create_journey_without_optional_answers(
    client: TestClient, db: Session
) -> None:
    """Location, budget and residency can all be skipped or null."""
    headers, _ = get_auth_headers(client, db)

    r = client.post(
        f"{settings.API_V1_STR}/journeys/",
        headers=headers,
        json={
            "questionnaire": {
                "property_use": "rent_out",
                "property_location": None,
                "budget_euros": None,
                "has_german_residency": None,
            }
        },
    )

    assert r.status_code == 201
    data = r.json()
    assert data["journey_version"] == 3
    assert data["property_location"] is None
    assert data["budget_euros"] is None
    assert data["total_steps"] == 7


def test_create_journey_rejects_min_budget_above_max(
    client: TestClient, db: Session
) -> None:
    headers, _ = get_auth_headers(client, db)

    r = client.post(
        f"{settings.API_V1_STR}/journeys/",
        headers=headers,
        json={"questionnaire": {"budget_euros": 200000, "budget_min_euros": 300000}},
    )

    assert r.status_code == 422


def test_create_journey_rejects_negative_budget(
    client: TestClient, db: Session
) -> None:
    headers, _ = get_auth_headers(client, db)

    r = client.post(
        f"{settings.API_V1_STR}/journeys/",
        headers=headers,
        json={"questionnaire": {"budget_euros": -1}},
    )

    assert r.status_code == 422


def test_create_journey_rejects_budget_above_column_limit(
    client: TestClient, db: Session
) -> None:
    headers, _ = get_auth_headers(client, db)

    r = client.post(
        f"{settings.API_V1_STR}/journeys/",
        headers=headers,
        json={"questionnaire": {"budget_euros": 3_000_000_000}},
    )

    assert r.status_code == 422


def test_v3_required_tasks_complete_step_and_advance_next_step(
    client: TestClient, db: Session
) -> None:
    """Checking the required tasks completes a v3 step; optional ones don't block."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey(client, headers)
    journey_id = journey["id"]

    detail = client.get(
        f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers
    ).json()
    step = detail["steps"][0]
    required = [t for t in step["tasks"] if t["is_required"]]
    optional = [t for t in step["tasks"] if not t["is_required"]]
    assert required and optional

    for task in required:
        r = client.patch(
            f"{settings.API_V1_STR}/journeys/{journey_id}/steps/{step['id']}"
            f"/tasks/{task['id']}",
            headers=headers,
            json={"is_completed": True},
        )
        assert r.status_code == 200

    r = client.get(
        f"{settings.API_V1_STR}/journeys/{journey_id}/next-step", headers=headers
    )
    next_step = r.json()
    assert next_step["has_next"] is True
    assert next_step["step"]["step_number"] == 2

    progress = client.get(
        f"{settings.API_V1_STR}/journeys/{journey_id}/progress", headers=headers
    ).json()
    assert progress["completed_steps"] == 1
    assert progress["current_step_number"] == 2


def test_opening_v2_journey_moves_it_onto_v3(client: TestClient, db: Session) -> None:
    """A journey created on v2 is moved onto the v3 plan when it is opened."""
    from app.schemas.journey import QuestionnaireAnswers
    from app.services.journey_service import generate_journey

    headers, email = get_auth_headers(client, db)
    user = crud.get_user_by_email(session=db, email=email)
    assert user is not None
    journey = generate_journey(
        session=db,
        user_id=user.id,
        title="Legacy Journey",
        answers=QuestionnaireAnswers(
            property_type="apartment",
            property_location="BE",
            financing_type="mortgage",
            has_german_residency=True,
        ),
        journey_version=2,
    )

    listed = client.get(f"{settings.API_V1_STR}/journeys/", headers=headers)
    r = client.get(f"{settings.API_V1_STR}/journeys/{journey.id}", headers=headers)

    assert listed.status_code == 200
    row = next(j for j in listed.json()["data"] if j["id"] == str(journey.id))
    assert row["journey_version"] == 3
    assert row["total_steps"] == 7
    assert r.status_code == 200
    data = r.json()
    assert data["journey_version"] == 3
    assert data["title"] == "Legacy Journey"
    titles = [s["title"] for s in data["steps"]]
    assert titles[0] == "Know your total cost"
    assert len(titles) == 7
    assert all(len(s["tasks"]) <= 3 for s in data["steps"])


def test_update_property_goals_first_save(client: TestClient, db: Session) -> None:
    """Test saving property goals for the first time (property_goals starts as null)."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey(client, headers)
    journey_id = journey["id"]

    goals_data = {
        "preferred_property_type": "apartment",
        "min_rooms": 3,
        "min_bathrooms": 1,
        "preferred_floor": "middle",
        "has_elevator_required": False,
        "features": ["balcony", "parking"],
        "additional_notes": "Near schools",
        "is_completed": True,
    }

    r = client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
        json=goals_data,
    )

    assert r.status_code == 200
    data = r.json()
    assert data["preferred_property_type"] == "apartment"
    assert data["min_rooms"] == 3
    assert data["features"] == ["balcony", "parking"]
    assert data["is_completed"] is True

    # Verify data persists via GET
    r = client.get(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
    )
    assert r.status_code == 200
    persisted = r.json()
    assert persisted["preferred_property_type"] == "apartment"
    assert persisted["min_rooms"] == 3
    assert persisted["features"] == ["balcony", "parking"]


def test_update_property_goals_second_save_persists(
    client: TestClient, db: Session
) -> None:
    """Regression test: second PATCH to property-goals must persist the new values.

    This catches the SQLAlchemy JSONB mutation bug where re-assigning the same
    dict object causes no change to be detected and the UPDATE is skipped.
    """
    headers, _ = get_auth_headers(client, db)
    journey = create_journey(client, headers)
    journey_id = journey["id"]

    # First save
    r = client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
        json={
            "preferred_property_type": "apartment",
            "min_rooms": 2,
            "is_completed": False,
        },
    )
    assert r.status_code == 200

    # Second save with different values
    r = client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
        json={
            "preferred_property_type": "house",
            "min_rooms": 4,
            "features": ["garden", "parking"],
            "is_completed": True,
        },
    )
    assert r.status_code == 200
    data = r.json()
    assert data["preferred_property_type"] == "house"
    assert data["min_rooms"] == 4
    assert data["features"] == ["garden", "parking"]
    assert data["is_completed"] is True

    # Re-fetch via GET to confirm DB was updated (not just in-memory response)
    r = client.get(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
    )
    assert r.status_code == 200
    persisted = r.json()
    assert persisted["preferred_property_type"] == "house", (
        "Second save did not persist: property_goals not updated in DB"
    )
    assert persisted["min_rooms"] == 4
    assert persisted["features"] == ["garden", "parking"]
    assert persisted["is_completed"] is True

    # Also verify the journey detail endpoint returns updated goals
    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    assert r.status_code == 200
    journey_goals = r.json()["property_goals"]
    assert journey_goals is not None
    assert journey_goals["preferred_property_type"] == "house"


def create_journey_with_state_location(
    client: TestClient, headers: dict[str, str]
) -> dict:
    """Helper to create a journey with a valid German state code as location.

    Uses "BE" (Berlin) so that market insight generation can look up static data.
    """
    journey_data = {
        "title": "Berlin Property Journey",
        "questionnaire": {
            "property_type": "apartment",
            "property_location": "BE",
            "financing_type": "mortgage",
            "is_first_time_buyer": True,
            "has_german_residency": True,
            "budget_euros": 400000,
        },
    }
    r = client.post(
        f"{settings.API_V1_STR}/journeys/",
        headers=headers,
        json=journey_data,
    )
    return r.json()


def test_completing_property_goals_generates_market_insights(
    client: TestClient, db: Session
) -> None:
    """Market insights are generated when property goals are completed for the first time."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey_with_state_location(client, headers)
    journey_id = journey["id"]

    # Confirm no insights exist yet
    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    assert r.json()["market_insights"] is None

    # Complete Step 1 property goals
    r = client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
        json={
            "preferred_property_type": "apartment",
            "min_rooms": 2,
            "is_completed": True,
        },
    )
    assert r.status_code == 200

    # Verify insights were generated and attached to journey
    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    assert r.status_code == 200
    data = r.json()
    insights = data["market_insights"]
    assert insights is not None
    assert insights["state_code"] == "BE"
    assert insights["state_name"] == "Berlin"
    assert insights["property_type"] == "apartment"
    assert insights["trend"] == "rising"
    assert "generated_at" in insights
    assert insights["estimated_size_sqm"] is not None  # budget was provided


def test_market_insights_not_regenerated_if_already_exists(
    client: TestClient, db: Session
) -> None:
    """Re-saving property goals does not overwrite previously generated insights."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey_with_state_location(client, headers)
    journey_id = journey["id"]

    # First completion: generates insights
    client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
        json={"preferred_property_type": "apartment", "is_completed": True},
    )
    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    first_generated_at = r.json()["market_insights"]["generated_at"]

    # Second completion: insights must NOT be overwritten
    client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
        json={"preferred_property_type": "house", "is_completed": True},
    )
    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    second_generated_at = r.json()["market_insights"]["generated_at"]

    assert first_generated_at == second_generated_at, (
        "market_insights was regenerated on a second save; it should be preserved"
    )


def test_incomplete_goals_do_not_generate_insights(
    client: TestClient, db: Session
) -> None:
    """Saving property goals without is_completed=True must not generate insights."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey_with_state_location(client, headers)
    journey_id = journey["id"]

    client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
        json={"preferred_property_type": "apartment", "is_completed": False},
    )

    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    assert r.json()["market_insights"] is None


def test_goals_property_type_used_in_insights(client: TestClient, db: Session) -> None:
    """Insights use the property type set in goals, not the journey-level type."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey_with_state_location(client, headers)
    journey_id = journey["id"]

    # Journey property_type is "apartment"; override in goals with "house"
    client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
        json={
            "preferred_property_type": "house",
            "is_completed": True,
        },
    )

    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    insights = r.json()["market_insights"]
    assert insights["property_type"] == "house"
    assert insights["type_multiplier"] == 1.3


def test_unknown_location_skips_insight_generation(
    client: TestClient, db: Session
) -> None:
    """When property_location is a city name (not a state code), no insights are set."""
    from app.models.journey import Journey

    headers, _ = get_auth_headers(client, db)
    journey = create_journey(client, headers)
    journey_id = journey["id"]
    # New input must be a state code; legacy journeys may still store a city name
    legacy = db.get(Journey, uuid.UUID(journey_id))
    assert legacy is not None
    legacy.property_location = "Berlin"
    db.add(legacy)
    db.commit()

    client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
        json={"preferred_property_type": "apartment", "is_completed": True},
    )

    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    # "Berlin" is not a recognised state code → insights should remain None
    assert r.json()["market_insights"] is None


def test_property_use_live_in_round_trips(client: TestClient, db: Session) -> None:
    """Test that property_use 'live_in' round-trips through PATCH and GET."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey(client, headers)
    journey_id = journey["id"]

    r = client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
        json={
            "preferred_property_type": "apartment",
            "property_use": "live_in",
            "is_completed": True,
        },
    )
    assert r.status_code == 200
    assert r.json()["property_use"] == "live_in"

    # Verify via GET property-goals
    r = client.get(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
    )
    assert r.status_code == 200
    assert r.json()["property_use"] == "live_in"

    # Verify via GET journey detail
    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    assert r.status_code == 200
    assert r.json()["property_goals"]["property_use"] == "live_in"


def test_property_use_rent_out_round_trips(client: TestClient, db: Session) -> None:
    """Test that property_use 'rent_out' round-trips through PATCH and GET."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey(client, headers)
    journey_id = journey["id"]

    r = client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
        json={
            "property_use": "rent_out",
            "is_completed": False,
        },
    )
    assert r.status_code == 200
    assert r.json()["property_use"] == "rent_out"


def test_preferred_area_round_trips(client: TestClient, db: Session) -> None:
    """Test that preferred_area round-trips through PATCH and GET."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey_with_state_location(client, headers)
    journey_id = journey["id"]

    r = client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
        json={
            "preferred_property_type": "apartment",
            "preferred_area": "Mitte",
            "is_completed": True,
        },
    )
    assert r.status_code == 200
    assert r.json()["preferred_area"] == "Mitte"

    # Verify via GET property-goals
    r = client.get(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
    )
    assert r.json()["preferred_area"] == "Mitte"

    # Verify via GET journey detail
    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    assert r.json()["property_goals"]["preferred_area"] == "Mitte"
    # Market insights should also record the preferred area
    assert r.json()["market_insights"]["preferred_area"] == "Mitte"


def test_preferred_area_city_level_insights(client: TestClient, db: Session) -> None:
    """Setting preferred_area to a known city uses city-level pricing."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey_with_state_location(client, headers)  # BE
    journey_id = journey["id"]

    r = client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
        json={
            "preferred_property_type": "apartment",
            "preferred_area": "Mitte",
            "is_completed": True,
        },
    )
    assert r.status_code == 200

    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    insights = r.json()["market_insights"]
    # Mitte city data: avg_price_per_sqm = 6500 (vs Berlin state = 5200)
    assert insights["avg_price_per_sqm"] == 6500
    assert insights["price_range_min"] == 4500
    assert insights["price_range_max"] == 10000


def test_preferred_area_unknown_falls_back_to_state(
    client: TestClient, db: Session
) -> None:
    """An unknown preferred_area falls back to state-level pricing."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey_with_state_location(client, headers)  # BE
    journey_id = journey["id"]

    r = client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
        json={
            "preferred_property_type": "apartment",
            "preferred_area": "Neufahrn",
            "is_completed": True,
        },
    )
    assert r.status_code == 200

    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    insights = r.json()["market_insights"]
    # Falls back to Berlin state averages
    assert insights["avg_price_per_sqm"] == 5200
    assert insights["preferred_area"] == "Neufahrn"


def test_changing_preferred_area_regenerates_insights(
    client: TestClient, db: Session
) -> None:
    """Changing preferred_area regenerates market insights with new city data."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey_with_state_location(client, headers)  # BE
    journey_id = journey["id"]

    # First: complete with Mitte
    client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
        json={
            "preferred_property_type": "apartment",
            "preferred_area": "Mitte",
            "is_completed": True,
        },
    )
    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    first_insights = r.json()["market_insights"]
    assert first_insights["preferred_area"] == "Mitte"
    assert first_insights["avg_price_per_sqm"] == 6500

    # Second: change to Kreuzberg
    client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
        json={"preferred_area": "Kreuzberg"},
    )
    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    second_insights = r.json()["market_insights"]
    assert second_insights["preferred_area"] == "Kreuzberg"
    assert second_insights["avg_price_per_sqm"] == 5500
    assert second_insights["generated_at"] != first_insights["generated_at"]


def test_clearing_preferred_area_regenerates_state_level_insights(
    client: TestClient,
    db: Session,
) -> None:
    """Clearing preferred_area regenerates insights with state-level data."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey_with_state_location(client, headers)  # BE
    journey_id = journey["id"]

    # Set city-level area first
    client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
        json={
            "preferred_property_type": "apartment",
            "preferred_area": "Mitte",
            "is_completed": True,
        },
    )
    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    assert r.json()["market_insights"]["avg_price_per_sqm"] == 6500

    # Clear preferred_area → should fall back to state-level
    client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
        json={"preferred_area": None},
    )
    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    insights = r.json()["market_insights"]
    assert insights["preferred_area"] is None
    assert insights["avg_price_per_sqm"] == 5200  # Berlin state average


def test_preferred_area_case_insensitive_match(client: TestClient, db: Session) -> None:
    """City matching is case-insensitive."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey_with_state_location(client, headers)  # BE
    journey_id = journey["id"]

    r = client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
        json={
            "preferred_property_type": "apartment",
            "preferred_area": "mitte",  # lowercase
            "is_completed": True,
        },
    )
    assert r.status_code == 200

    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    insights = r.json()["market_insights"]
    assert insights["avg_price_per_sqm"] == 6500  # city-level data used


def test_create_journey_with_property_use_rent_out(
    client: TestClient, db: Session
) -> None:
    """property_use=rent_out adds the rent check to the evaluation step."""
    headers, _ = get_auth_headers(client, db)

    journey_data = {
        "title": "Investor Journey",
        "questionnaire": {
            "property_location": "BE",
            "budget_euros": 300000,
            "property_use": "rent_out",
        },
    }

    r = client.post(
        f"{settings.API_V1_STR}/journeys/",
        headers=headers,
        json=journey_data,
    )

    assert r.status_code == 201
    data = r.json()
    assert data["property_use"] == "rent_out"
    assert data["total_steps"] == 7

    detail = client.get(
        f"{settings.API_V1_STR}/journeys/{data['id']}", headers=headers
    ).json()
    evaluate_step = next(
        s for s in detail["steps"] if s["content_key"] == "find_and_evaluate"
    )
    task_titles = [t["title"] for t in evaluate_step["tasks"]]
    assert "Check the rent you can charge (Mietspiegel)" in task_titles


def test_create_journey_with_property_use_live_in_excludes_investor_steps(
    client: TestClient, db: Session
) -> None:
    """Test creating a journey with property_use=live_in excludes investor steps."""
    headers, _ = get_auth_headers(client, db)

    journey_data = {
        "title": "Live In Journey",
        "questionnaire": {
            "property_type": "apartment",
            "property_location": "BE",
            "financing_type": "mortgage",
            "is_first_time_buyer": True,
            "has_german_residency": True,
            "budget_euros": 300000,
            "property_use": "live_in",
        },
    }

    r = client.post(
        f"{settings.API_V1_STR}/journeys/",
        headers=headers,
        json=journey_data,
    )

    assert r.status_code == 201
    data = r.json()
    assert data["property_use"] == "live_in"

    step_titles = [step["title"] for step in data["steps"]]
    assert "Understand Landlord Obligations" not in step_titles
    assert "Set Up Rental Operations" not in step_titles


def test_create_journey_without_property_use_excludes_investor_steps(
    client: TestClient, db: Session
) -> None:
    """Test that journey created without property_use excludes investor steps (backward compat)."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey(client, headers)  # default has no property_use

    step_titles = [step["title"] for step in journey["steps"]]
    assert "Understand Landlord Obligations" not in step_titles
    assert "Set Up Rental Operations" not in step_titles


def test_property_use_invalid_value_returns_422(
    client: TestClient, db: Session
) -> None:
    """Test that an invalid property_use value returns 422."""
    headers, _ = get_auth_headers(client, db)
    journey = create_journey(client, headers)
    journey_id = journey["id"]

    r = client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/property-goals",
        headers=headers,
        json={
            "property_use": "invalid_value",
        },
    )
    assert r.status_code == 422


def _toggle_task(
    client: TestClient,
    headers: dict[str, str],
    journey_id: str,
    step_id: str,
    task_id: str,
    is_completed: bool,
) -> None:
    r = client.patch(
        f"{settings.API_V1_STR}/journeys/{journey_id}/steps/{step_id}/tasks/{task_id}",
        headers=headers,
        json={"is_completed": is_completed},
    )
    assert r.status_code == 200


def _detail(client: TestClient, headers: dict[str, str], journey_id: str) -> dict:
    r = client.get(f"{settings.API_V1_STR}/journeys/{journey_id}", headers=headers)
    assert r.status_code == 200
    return r.json()


def test_v3_financing_omitted_step_5_completes_on_required_tasks(
    client: TestClient, db: Session
) -> None:
    """Without financing_type the plan defaults to mortgage; step 5 needs the
    loan offer and the signature, not the optional draft review."""
    headers, _ = get_auth_headers(client, db)
    r = client.post(
        f"{settings.API_V1_STR}/journeys/",
        headers=headers,
        json={"questionnaire": {"property_use": "live_in"}},
    )
    journey_id = r.json()["id"]
    step = next(
        s
        for s in _detail(client, headers, journey_id)["steps"]
        if s["content_key"] == "notary_contract"
    )
    assert step["step_number"] == 5
    required = [t for t in step["tasks"] if t["is_required"]]
    assert [t["title"] for t in required] == [
        "Get the binding loan offer before you sign",
        "Sign the Kaufvertrag at the notary",
    ]

    _toggle_task(client, headers, journey_id, step["id"], required[0]["id"], True)
    step_now = _detail(client, headers, journey_id)["steps"][4]
    assert step_now["status"] == "in_progress"

    _toggle_task(client, headers, journey_id, step["id"], required[1]["id"], True)
    step_now = _detail(client, headers, journey_id)["steps"][4]
    assert step_now["status"] == "completed"


def test_v3_cash_buyer_can_finish_step_5_without_loan_offer(
    client: TestClient, db: Session
) -> None:
    headers, _ = get_auth_headers(client, db)
    r = client.post(
        f"{settings.API_V1_STR}/journeys/",
        headers=headers,
        json={"questionnaire": {"property_use": "live_in", "financing_type": "cash"}},
    )
    journey_id = r.json()["id"]
    step = _detail(client, headers, journey_id)["steps"][4]
    required = [t for t in step["tasks"] if t["is_required"]]
    assert [t["title"] for t in required] == ["Sign the Kaufvertrag at the notary"]

    _toggle_task(client, headers, journey_id, step["id"], required[0]["id"], True)

    assert _detail(client, headers, journey_id)["steps"][4]["status"] == "completed"


def test_v3_unchecking_optional_task_keeps_step_complete(
    client: TestClient, db: Session
) -> None:
    headers, _ = get_auth_headers(client, db)
    journey_id = create_journey(client, headers)["id"]
    step = _detail(client, headers, journey_id)["steps"][0]
    required = next(t for t in step["tasks"] if t["is_required"])
    optional = next(t for t in step["tasks"] if not t["is_required"])

    _toggle_task(client, headers, journey_id, step["id"], optional["id"], True)
    _toggle_task(client, headers, journey_id, step["id"], required["id"], True)
    assert _detail(client, headers, journey_id)["steps"][0]["status"] == "completed"

    _toggle_task(client, headers, journey_id, step["id"], optional["id"], False)

    assert _detail(client, headers, journey_id)["steps"][0]["status"] == "completed"


_EVALUATION_INPUTS = {
    "property_info": {"square_meters": 60.0, "purchase_price": 300_000.0},
    "rent": {"rent_per_sqm": 12.0},
    "operating_costs": {},
    "financing": {"loan_percent": 80.0},
}


def test_saving_evaluation_completes_v3_evaluate_step(
    client: TestClient, db: Session
) -> None:
    """Saving an evaluation for step 3 checks its keyed task and completes it."""
    headers, _ = get_auth_headers(client, db)
    journey_id = create_journey(client, headers)["id"]
    step = next(
        s
        for s in _detail(client, headers, journey_id)["steps"]
        if s["content_key"] == "find_and_evaluate"
    )

    r = client.post(
        f"{settings.API_V1_STR}/calculators/property-evaluations",
        headers=headers,
        json={
            "name": "Flat",
            "journey_step_id": step["id"],
            "inputs": _EVALUATION_INPUTS,
        },
    )
    assert r.status_code == 201

    step_now = next(
        s
        for s in _detail(client, headers, journey_id)["steps"]
        if s["id"] == step["id"]
    )
    assert step_now["status"] == "completed"
    evaluate_task = next(t for t in step_now["tasks"] if t["is_required"])
    assert evaluate_task["is_completed"] is True


def test_saving_evaluation_rejects_other_users_step(
    client: TestClient, db: Session
) -> None:
    """A journey_step_id from someone else's journey is a 404 and saves nothing."""
    owner_headers, _ = get_auth_headers(client, db)
    journey_id = create_journey(client, owner_headers)["id"]
    step = _detail(client, owner_headers, journey_id)["steps"][2]

    other_headers, _ = get_auth_headers(client, db)
    r = client.post(
        f"{settings.API_V1_STR}/calculators/property-evaluations",
        headers=other_headers,
        json={
            "name": "Flat",
            "journey_step_id": step["id"],
            "inputs": _EVALUATION_INPUTS,
        },
    )
    assert r.status_code == 404

    step_now = _detail(client, owner_headers, journey_id)["steps"][2]
    assert step_now["status"] == "not_started"
    saved = client.get(
        f"{settings.API_V1_STR}/calculators/property-evaluations",
        headers=other_headers,
    )
    assert saved.status_code == 200
    assert saved.json()["count"] == 0


def test_create_journey_rejects_unknown_state_code(
    client: TestClient, db: Session
) -> None:
    headers, _ = get_auth_headers(client, db)

    r = client.post(
        f"{settings.API_V1_STR}/journeys/",
        headers=headers,
        json={"questionnaire": {"property_location": "Atlantis"}},
    )

    assert r.status_code == 422
