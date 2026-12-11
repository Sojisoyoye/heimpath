"""Emails in the recipient's language (task #323).

Every email generator renders German for "de" and falls back to English for
an unknown language. The catalogues must cover the same keys.
"""

import json
import re
import uuid
from collections.abc import Callable
from datetime import date, datetime, timezone
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
from jinja2 import StrictUndefined
from sqlmodel import Session

from app.core.config import settings
from app.core.legal import COMBINED_DISCLAIMER_TEXT
from app.email_i18n import (
    email_copy,
    format_date,
    format_datetime,
    format_eur,
    resolve_language,
)
from app.models.notification import NotificationType
from app.services import (
    digest_service,
    lead_drip_service,
    lead_service,
    notification_service,
)
from app.services.pass_confirmation import (
    build_confirmation_email,
    build_payment_failed_email,
)
from app.utils import (
    EmailData,
    _jinja_env,
    generate_email_verification_email,
    generate_new_account_email,
    generate_reset_password_email,
)

CATALOGUE_DIR = Path(__file__).parent.parent / "app" / "email-templates" / "i18n"
NBSP = " "


@pytest.fixture(autouse=True)
def strict_templates(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(_jinja_env, "undefined", StrictUndefined)


def _catalogue(language: str) -> dict:
    return json.loads((CATALOGUE_DIR / f"{language}.json").read_text("utf-8"))


# ---------------------------------------------------------------------------
# Mechanism
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        ("de", "de"),
        ("DE", "de"),
        ("de-AT", "de"),
        ("de_DE", "de"),
        ("en", "en"),
        ("fr", "en"),
        ("", "en"),
        (None, "en"),
        (MagicMock(), "en"),
    ],
)
def test_resolve_language(value: object, expected: str) -> None:
    assert resolve_language(value) == expected


def test_german_catalogue_covers_every_english_key() -> None:
    english, german = _catalogue("en"), _catalogue("de")
    assert set(english) == set(german)
    for section, strings in english.items():
        missing = set(strings) - set(german[section])
        assert not missing, f"{section}: {missing}"
    en_drip = english["lead_drip"]["emails"]
    de_drip = german["lead_drip"]["emails"]
    assert list(en_drip) == list(de_drip)
    for key, text in en_drip.items():
        assert set(text) == set(de_drip[key]), key
        for part in ("intro", "points", "outro", "links"):
            assert len(text[part]) == len(de_drip[key][part]), (key, part)


def test_missing_key_falls_back_to_english() -> None:
    assert email_copy("verify_email", "de")["paste_link"].startswith("Oder")
    assert email_copy("no_such_email", "de")["paste_link"].startswith("Oder")
    assert email_copy("verify_email", "xx") == email_copy("verify_email", "en")


def test_dates_per_language() -> None:
    assert format_date(date(2026, 12, 10), "de") == "10. Dezember 2026"
    assert format_date(date(2026, 3, 1), "de") == "1. März 2026"
    assert format_date(date(2026, 12, 10), "en") == "10 December 2026"
    # Datetimes are shown in Berlin time.
    late = datetime(2026, 12, 9, 23, 28, tzinfo=timezone.utc)
    assert format_date(late, "de") == "10. Dezember 2026"
    assert format_datetime(late, "de") == "10. Dezember 2026, 00:28 Uhr MEZ"
    assert format_datetime(late, "en") == "10 December 2026, 00:28 CET"
    summer = datetime(2026, 7, 1, 10, 0, tzinfo=timezone.utc)
    assert format_datetime(summer, "de") == "1. Juli 2026, 12:00 Uhr MESZ"


def test_money_per_language() -> None:
    assert format_eur(89, "de") == f"89{NBSP}€"
    assert format_eur(89, "en") == "€89"
    assert format_eur(1234.5, "de") == f"1.234,50{NBSP}€"
    assert format_eur(1234.5, "en") == "€1,234.50"
    assert format_eur(350000, "de", decimals=0) == f"350.000{NBSP}€"
    assert format_eur(-120, "de", decimals=0) == f"−120{NBSP}€"
    assert format_eur(-120, "en", decimals=0) == "−€120"


# ---------------------------------------------------------------------------
# Generators: German subject and copy, English fallback
# ---------------------------------------------------------------------------


def _lead(language: str | None) -> MagicMock:
    lead = MagicMock(id=uuid.uuid4(), email="lead@example.com")
    lead.language = language
    return lead


def _notification(language: str | None) -> EmailData:
    user = MagicMock(email="buyer@example.com")
    user.preferred_language = language
    session = MagicMock()
    session.get.return_value = user
    fake_settings = MagicMock(
        emails_enabled=True,
        NOTIFICATION_EMAILS_ENABLED=True,
        FRONTEND_HOST=settings.FRONTEND_HOST,
        PROJECT_NAME=settings.PROJECT_NAME,
    )
    with (
        patch.object(notification_service, "settings", fake_settings),
        patch("app.utils.send_email") as send,
    ):
        notification_service._send_notification_email(
            session,
            uuid.uuid4(),
            NotificationType.CALCULATION_SAVED,
            "Property Evaluation Saved",
            "Your property evaluation has been saved.",
            "/evaluate",
        )
    kwargs = send.call_args.kwargs
    return EmailData(html_content=kwargs["html_content"], subject=kwargs["subject"])


def _digest(language: str | None) -> EmailData:
    user = MagicMock(id=uuid.uuid4(), email="buyer@example.com")
    user.full_name = "Ada"
    user.preferred_language = language
    data = {
        "properties": [{"name": "Altbau in Leipzig", "summary": "x"}],
        "stats": {"properties_evaluated": 3, "cost_calculations_saved": 1},
    }
    with patch("app.utils.send_email") as send:
        digest_service._send_digest_email(user, data)
    kwargs = send.call_args.kwargs
    return EmailData(html_content=kwargs["html_content"], subject=kwargs["subject"])


def _drip(step: int) -> Callable[[str | None], EmailData]:
    return lambda language: lead_drip_service.build_email(uuid.uuid4(), step, language)[
        0
    ]


# (name, generator, German subject, German phrase, English subject)
GENERATORS: list[tuple[str, Callable[[str | None], EmailData], str, str, str]] = [
    (
        "verify_email",
        lambda lang: generate_email_verification_email(
            "a@example.com", "tok", 24, language=lang
        ),
        "Bestätigen Sie Ihre E-Mail-Adresse und legen Sie los",
        "Der Link ist 24 Stunden gültig.",
        "Confirm your email to start checking apartments",
    ),
    (
        "reset_password",
        lambda lang: generate_reset_password_email(
            "a@example.com", "a@example.com", "tok", language=lang
        ),
        f"Neues Passwort für {settings.PROJECT_NAME} festlegen",
        "Ihr Passwort bleibt unverändert.",
        f"Choose a new {settings.PROJECT_NAME} password",
    ),
    (
        "new_account",
        lambda lang: generate_new_account_email(
            "n@example.com", "n@example.com", "tok", language=lang
        ),
        f"Ihr {settings.PROJECT_NAME}-Konto ist bereit: Legen Sie Ihr Passwort fest",
        "Der Link ist 7 Tage gültig.",
        f"Your {settings.PROJECT_NAME} account is ready: set your password",
    ),
    (
        "notification",
        _notification,
        f"{settings.PROJECT_NAME}: Property Evaluation Saved",
        "Meine Bewertung ansehen",
        f"{settings.PROJECT_NAME}: Property Evaluation Saved",
    ),
    (
        "weekly_digest",
        _digest,
        "Ihre Immobilien diese Woche",
        "Hallo Ada, Sie haben diese Woche 3 Immobilien geprüft und "
        "1 Kostenberechnung gespeichert.",
        "Your properties this week",
    ),
    (
        "lead_confirm",
        lambda lang: lead_service.build_confirm_email(_lead(lang)),
        "Jetzt bestätigen und Checkliste erhalten",
        "Sie haben die Expat-Checkliste 2026 für den Immobilienkauf in "
        "Deutschland angefordert.",
        "Confirm to get your checklist",
    ),
    (
        "lead_checklist",
        lambda lang: lead_service.build_checklist_email(_lead(lang))[0],
        "Ihre Expat-Checkliste 2026 für den Immobilienkauf in Deutschland",
        "HeimPath-Tipps abbestellen",
        f"Your {lead_service.CHECKLIST_TITLE}",
    ),
    (
        "lead_drip_1",
        _drip(0),
        "Kaufnebenkosten: was zum Kaufpreis noch dazukommt",
        "HeimPath-Tipps 1 von 5",
        "The costs on top of the price (Kaufnebenkosten)",
    ),
    (
        "lead_drip_2",
        _drip(1),
        "Baufinanzierung in Deutschland als Expat",
        "Niederlassungserlaubnis",
        "Getting a German mortgage as an expat",
    ),
    (
        "lead_drip_3",
        _drip(2),
        "Was beim Notar passiert",
        "Auflassungsvormerkung im Grundbuch",
        "What happens at the Notar",
    ),
    (
        "lead_drip_4",
        _drip(3),
        "Drei Kosten, die sich in den Unterlagen einer Wohnung verstecken",
        "Eigentümergemeinschaft",
        "Three costs that hide in an apartment's paperwork",
    ),
    (
        "lead_drip_5",
        _drip(4),
        "Wenn Sie eine Immobilie im Blick haben",
        f"Der Pass kostet einmalig {settings.PASS_PRICE_EUR}{NBSP}€",
        "When you have an apartment in mind",
    ),
    (
        "pass_payment_failed",
        build_payment_failed_email,
        "Ihre Zahlung für den HeimPath Pass ist fehlgeschlagen",
        "Zahlung erneut versuchen",
        "Your HeimPath Pass payment did not go through",
    ),
]


@pytest.mark.parametrize(
    ("generate", "subject", "phrase"),
    [case[1:4] for case in GENERATORS],
    ids=[case[0] for case in GENERATORS],
)
def test_german_email(
    generate: Callable[[str | None], EmailData], subject: str, phrase: str
) -> None:
    email = generate("de")
    assert email.subject == subject
    assert phrase in email.html_content
    assert ">Impressum</a>" in email.html_content
    assert "Wissen, ob sich eine Immobilie in Deutschland lohnt." in email.html_content
    assert "{{" not in email.html_content
    assert "{%" not in email.html_content


@pytest.mark.parametrize(
    ("generate", "subject"),
    [(case[1], case[4]) for case in GENERATORS],
    ids=[case[0] for case in GENERATORS],
)
@pytest.mark.parametrize("language", ["fr", None])
def test_unknown_language_falls_back_to_english(
    generate: Callable[[str | None], EmailData], subject: str, language: str | None
) -> None:
    email = generate(language)
    assert email.subject == subject
    assert ">Imprint</a>" in email.html_content
    # Same as the English email (tokens differ per call).
    assert _without_tokens(email.html_content) == _without_tokens(
        generate("en").html_content
    )


def _without_tokens(html: str) -> str:
    return re.sub(r"token=[^\"&<\s]+", "token=X", html)


def test_german_drip_uses_the_german_disclaimer_and_vat() -> None:
    html = lead_drip_service.build_email(uuid.uuid4(), 4, "de")[0].html_content
    assert "keine Rechtsdienstleistung (§ 2 RDG)" in html
    assert COMBINED_DISCLAIMER_TEXT.split(".")[0] not in html
    assert "inkl. MwSt." in html or "§ 19 UStG" in html
    assert "12 Monate Zugang" in html or "unbegrenzten Zugang" in html


def test_german_digest_formats_money_and_size() -> None:
    evaluation = MagicMock(
        purchase_price=350000, square_meters=75.5, cashflow_after_tax=-120.4
    )
    evaluation.name = None
    line = digest_service._property_line(evaluation, "de")
    assert line == {
        "name": "Immobilie ohne Namen",
        "summary": f"350.000{NBSP}€ · 75,5 m² · −120{NBSP}€/Monat nach Steuern",
    }


@pytest.mark.parametrize(
    ("action_url", "label"),
    [
        ("/journeys/1", "Meinen Kaufplan öffnen"),
        ("/evaluate", "Meine Bewertung ansehen"),
        ("/somewhere", "HeimPath öffnen"),
        (None, None),
    ],
)
def test_german_notification_action_labels(
    action_url: str | None, label: str | None
) -> None:
    assert (
        notification_service.action_label(
            NotificationType.STEP_COMPLETED, action_url, "de"
        )
        == label
    )


def test_german_pass_extension_label() -> None:
    from app.core.passes import THE_PASS

    label = notification_service.action_label(
        NotificationType.SUBSCRIPTION_EXPIRING, "/settings?tab=plan", "de"
    )
    price = f"{THE_PASS.price_eur_cents // 100}{NBSP}€"
    months = THE_PASS.duration_months
    expected = (
        f"{months} Monate verlängern – {price}" if months else f"Pass kaufen – {price}"
    )
    assert label == expected


def test_german_pass_confirmation(db: Session) -> None:
    from tests.api.routes.test_pass_confirmation import _purchase

    purchase = _purchase(db)
    email = build_confirmation_email(db, purchase, "de")
    html = email.html_content
    assert email.subject == "Ihre Bestellbestätigung: HeimPath Pass"
    assert "10. Dezember 2026" in html  # order date, Berlin
    assert "10. Dezember 2027" in html  # end date
    assert f"89{NBSP}€" in html
    assert "inkl. MwSt." in html
    assert "12 Monate" in html
    assert "10. Dezember 2026, 00:28 Uhr MEZ" in html  # consent timestamp
    assert "Widerrufsrecht" in html
    assert "binnen 14 Tagen ohne Angabe von Gründen" in html
    assert "Muster-Widerrufsformular" in html
    assert "Hiermit widerrufe(n) ich/wir (*)" in html
    assert "Persönlicher Kaufplan mit Checklisten" in html
    # Shown in English at checkout, so quoted in English with a translation.
    assert "I want my HeimPath Pass to start immediately." in html
    assert "Auf Deutsch: „Ich möchte, dass mein HeimPath Pass sofort beginnt." in html


def test_unknown_language_pass_confirmation_is_english(db: Session) -> None:
    from tests.api.routes.test_pass_confirmation import _purchase

    purchase = _purchase(db)
    html = build_confirmation_email(db, purchase, "fr").html_content
    assert "Right of withdrawal" in html
    assert "10 December 2026" in html
    assert "Auf Deutsch" not in html
