"""Beta pass codes and testimonials (task #320)."""

from datetime import datetime, timedelta, timezone

from dateutil.relativedelta import relativedelta
from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app import crud
from app.core.config import settings
from app.core.passes import get_pass
from app.models import PassPurchase, PassRedeemCode, User, UserCreate
from app.models import Testimonial as TestimonialModel
from app.services import pass_service
from app.services.pass_code_service import normalise_code
from tests.utils.utils import random_email, random_lower_string

API = settings.API_V1_STR


def _new_user(client: TestClient, db: Session) -> tuple[User, dict[str, str]]:
    email = random_email()
    password = random_lower_string()
    user = crud.create_user(
        session=db, user_create=UserCreate(email=email, password=password)
    )
    user.email_verified = True
    db.add(user)
    db.commit()
    r = client.post(
        f"{API}/login/access-token",
        data={"username": email, "password": password},
    )
    return user, {"Authorization": f"Bearer {r.json()['access_token']}"}


def _create_codes(
    client: TestClient, headers: dict[str, str], **body: object
) -> list[dict]:
    r = client.post(f"{API}/admin/pass-codes", headers=headers, json=body)
    assert r.status_code == 201, r.text
    return r.json()


def _fresh_user(db: Session, user: User) -> User:
    db.expire_all()
    fresh = db.get(User, user.id)
    assert fresh is not None
    return fresh


def _aware(value: datetime | None) -> datetime | None:
    if value is not None and value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value


class TestAdminPassCodes:
    def test_superuser_creates_codes(
        self, client: TestClient, superuser_token_headers: dict[str, str]
    ) -> None:
        codes = _create_codes(client, superuser_token_headers, count=3, source="reddit")
        assert len(codes) == 3
        assert len({c["code"] for c in codes}) == 3
        for code in codes:
            assert code["code"].startswith("BETA-")
            assert code["duration_months"] == 6
            assert code["source"] == "reddit"
            assert code["redeemed_at"] is None

    def test_regular_user_cannot_create_codes(
        self, client: TestClient, db: Session
    ) -> None:
        _, headers = _new_user(client, db)
        r = client.post(f"{API}/admin/pass-codes", headers=headers, json={"count": 1})
        assert r.status_code == 403

    def test_rejects_expiry_in_the_past(
        self, client: TestClient, superuser_token_headers: dict[str, str]
    ) -> None:
        past = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()
        r = client.post(
            f"{API}/admin/pass-codes",
            headers=superuser_token_headers,
            json={"count": 1, "expires_at": past},
        )
        assert r.status_code == 400

    def test_list_filters_by_state(
        self,
        client: TestClient,
        db: Session,
        superuser_token_headers: dict[str, str],
    ) -> None:
        source = f"list-test-{random_lower_string()[:8]}"
        [code] = _create_codes(client, superuser_token_headers, source=source)
        _, headers = _new_user(client, db)
        client.post(
            f"{API}/subscriptions/passes/redeem",
            headers=headers,
            json={"code": code["code"]},
        )
        redeemed = client.get(
            f"{API}/admin/pass-codes?state=redeemed&source={source}",
            headers=superuser_token_headers,
        ).json()
        unused = client.get(
            f"{API}/admin/pass-codes?state=unused&source={source}",
            headers=superuser_token_headers,
        ).json()
        assert [c["code"] for c in redeemed] == [code["code"]]
        assert unused == []

    def test_revoke_only_unused_codes(
        self,
        client: TestClient,
        db: Session,
        superuser_token_headers: dict[str, str],
    ) -> None:
        unused, used = _create_codes(client, superuser_token_headers, count=2)
        _, headers = _new_user(client, db)
        client.post(
            f"{API}/subscriptions/passes/redeem",
            headers=headers,
            json={"code": used["code"]},
        )
        r = client.delete(
            f"{API}/admin/pass-codes/{unused['id']}", headers=superuser_token_headers
        )
        assert r.status_code == 204
        r = client.delete(
            f"{API}/admin/pass-codes/{used['id']}", headers=superuser_token_headers
        )
        assert r.status_code == 409


class TestRedeem:
    def test_redeem_grants_six_months(
        self,
        client: TestClient,
        db: Session,
        superuser_token_headers: dict[str, str],
    ) -> None:
        [code] = _create_codes(client, superuser_token_headers)
        user, headers = _new_user(client, db)
        before = datetime.now(timezone.utc)

        r = client.post(
            f"{API}/subscriptions/passes/redeem",
            headers=headers,
            json={"code": code["code"]},
        )

        assert r.status_code == 200, r.text
        assert r.json()["duration_months"] == 6
        fresh = _fresh_user(db, user)
        assert fresh.pass_code == "buyer"
        expires = _aware(fresh.pass_expires_at)
        assert expires is not None
        assert before + relativedelta(months=6) - timedelta(minutes=1) <= expires
        assert expires <= datetime.now(timezone.utc) + relativedelta(months=6)
        purchase = db.exec(
            select(PassPurchase).where(PassPurchase.user_id == user.id)
        ).one()
        assert purchase.amount_cents == 0
        assert purchase.stripe_payment_intent_id is None
        me = client.get(f"{API}/users/me", headers=headers).json()
        assert me["pass_code"] == "buyer"

    def test_code_is_single_use(
        self,
        client: TestClient,
        db: Session,
        superuser_token_headers: dict[str, str],
    ) -> None:
        [code] = _create_codes(client, superuser_token_headers)
        _, first = _new_user(client, db)
        _, second = _new_user(client, db)
        assert (
            client.post(
                f"{API}/subscriptions/passes/redeem",
                headers=first,
                json={"code": code["code"]},
            ).status_code
            == 200
        )
        r = client.post(
            f"{API}/subscriptions/passes/redeem",
            headers=second,
            json={"code": code["code"]},
        )
        assert r.status_code == 400
        assert r.json()["detail"]["code"] == "code_invalid"

    def test_expired_code_is_rejected(
        self,
        client: TestClient,
        db: Session,
        superuser_token_headers: dict[str, str],
    ) -> None:
        [code] = _create_codes(client, superuser_token_headers)
        row = db.get(PassRedeemCode, code["id"])
        assert row is not None
        row.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.add(row)
        db.commit()
        _, headers = _new_user(client, db)
        r = client.post(
            f"{API}/subscriptions/passes/redeem",
            headers=headers,
            json={"code": code["code"]},
        )
        assert r.status_code == 400
        assert r.json()["detail"]["code"] == "code_invalid"

    def test_unknown_code_is_rejected(self, client: TestClient, db: Session) -> None:
        _, headers = _new_user(client, db)
        r = client.post(
            f"{API}/subscriptions/passes/redeem",
            headers=headers,
            json={"code": "BETA-NOPE-NOPE"},
        )
        assert r.status_code == 400
        assert r.json()["detail"]["code"] == "code_invalid"

    def test_one_code_per_account(
        self,
        client: TestClient,
        db: Session,
        superuser_token_headers: dict[str, str],
    ) -> None:
        first, second = _create_codes(client, superuser_token_headers, count=2)
        _, headers = _new_user(client, db)
        client.post(
            f"{API}/subscriptions/passes/redeem",
            headers=headers,
            json={"code": first["code"]},
        )
        r = client.post(
            f"{API}/subscriptions/passes/redeem",
            headers=headers,
            json={"code": second["code"]},
        )
        assert r.status_code == 409
        assert r.json()["detail"]["code"] == "already_redeemed"

    def test_accepts_lowercase_without_dashes(
        self,
        client: TestClient,
        db: Session,
        superuser_token_headers: dict[str, str],
    ) -> None:
        [code] = _create_codes(client, superuser_token_headers)
        typed = code["code"].replace("-", "").lower()
        _, headers = _new_user(client, db)
        r = client.post(
            f"{API}/subscriptions/passes/redeem",
            headers=headers,
            json={"code": f"  {typed} "},
        )
        assert r.status_code == 200, r.text

    def test_free_months_stack_after_a_paid_pass(
        self,
        client: TestClient,
        db: Session,
        superuser_token_headers: dict[str, str],
    ) -> None:
        [code] = _create_codes(client, superuser_token_headers)
        user, headers = _new_user(client, db)
        definition = get_pass("buyer")
        assert definition is not None
        pass_service.grant_pass(
            db,
            user_id=user.id,
            definition=definition,
            checkout_session_id=f"cs_test_{user.id}",
            payment_intent_id=f"pi_test_{user.id}",
            amount_cents=8900,
            currency="eur",
            duration_months=12,
        )
        db.commit()
        paid_end = _aware(_fresh_user(db, user).pass_expires_at)
        assert paid_end is not None

        r = client.post(
            f"{API}/subscriptions/passes/redeem",
            headers=headers,
            json={"code": code["code"]},
        )

        assert r.status_code == 200, r.text
        new_end = _aware(_fresh_user(db, user).pass_expires_at)
        assert new_end == paid_end + relativedelta(months=6)

    def test_free_pass_gets_no_order_confirmation(
        self,
        client: TestClient,
        db: Session,
        superuser_token_headers: dict[str, str],
    ) -> None:
        [code] = _create_codes(client, superuser_token_headers)
        user, headers = _new_user(client, db)
        client.post(
            f"{API}/subscriptions/passes/redeem",
            headers=headers,
            json={"code": code["code"]},
        )
        purchase = db.exec(
            select(PassPurchase).where(PassPurchase.user_id == user.id)
        ).one()

        retry, given_up = pass_service.due_confirmations(
            db, now=datetime.now(timezone.utc) + timedelta(hours=1)
        )

        assert purchase.id not in retry
        assert purchase.id not in given_up


def test_normalise_code() -> None:
    assert normalise_code("beta7k2mq9xd") == "BETA-7K2M-Q9XD"
    assert normalise_code(" BETA-7K2M-Q9XD ") == "BETA-7K2M-Q9XD"


# ---------------------------------------------------------------------------
# Testimonials
# ---------------------------------------------------------------------------

_QUOTE = "HeimPath showed me the Hausgeld was far too low before I signed."


class TestTestimonials:
    def test_submit_requires_consent(self, client: TestClient, db: Session) -> None:
        _, headers = _new_user(client, db)
        r = client.post(
            f"{API}/testimonials/",
            headers=headers,
            json={"quote": _QUOTE, "display_name": "Priya S.", "consent": False},
        )
        assert r.status_code == 400
        assert r.json()["detail"]["code"] == "consent_required"

    def test_submit_requires_login(self, client: TestClient) -> None:
        r = client.post(
            f"{API}/testimonials/",
            json={"quote": _QUOTE, "display_name": "Priya S.", "consent": True},
        )
        assert r.status_code == 401

    def test_pending_is_private_until_approved(
        self,
        client: TestClient,
        db: Session,
        superuser_token_headers: dict[str, str],
    ) -> None:
        _, headers = _new_user(client, db)
        r = client.post(
            f"{API}/testimonials/",
            headers=headers,
            json={
                "quote": _QUOTE,
                "display_name": "Priya S.",
                "city": "Berlin",
                "consent": True,
            },
        )
        assert r.status_code == 201, r.text
        testimonial_id = r.json()["id"]
        stored = db.get(TestimonialModel, testimonial_id)
        assert stored is not None
        assert "publish" in stored.consent_text

        public = client.get(f"{API}/testimonials/").json()
        assert testimonial_id not in [t["id"] for t in public["data"]]
        assert public["consent_text"]

        r = client.patch(
            f"{API}/admin/testimonials/{testimonial_id}",
            headers=superuser_token_headers,
            json={"is_approved": True},
        )
        assert r.status_code == 200
        public = client.get(f"{API}/testimonials/").json()
        shown = [t for t in public["data"] if t["id"] == testimonial_id]
        assert shown and shown[0]["city"] == "Berlin"
        assert "consent_text" not in shown[0]

        r = client.delete(
            f"{API}/admin/testimonials/{testimonial_id}",
            headers=superuser_token_headers,
        )
        assert r.status_code == 204
        public = client.get(f"{API}/testimonials/").json()
        assert testimonial_id not in [t["id"] for t in public["data"]]

    def test_limit_per_user(self, client: TestClient, db: Session) -> None:
        _, headers = _new_user(client, db)
        body = {"quote": _QUOTE, "display_name": "Priya S.", "consent": True}
        for _ in range(3):
            assert (
                client.post(
                    f"{API}/testimonials/", headers=headers, json=body
                ).status_code
                == 201
            )
        r = client.post(f"{API}/testimonials/", headers=headers, json=body)
        assert r.status_code == 409

    def test_admin_list_requires_superuser(
        self, client: TestClient, db: Session
    ) -> None:
        _, headers = _new_user(client, db)
        r = client.get(f"{API}/admin/testimonials", headers=headers)
        assert r.status_code == 403
