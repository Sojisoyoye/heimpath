"""Turn the /terms page source into the terms emailed with each order (#312).

The frontend page (frontend/src/routes/terms.tsx) is the one source of the
wording. ``jsx_to_email_html`` converts its sections into the jinja template
app/legal/terms.html, with the same placeholders for the values the page
reads from the API (price, VAT wording, seller details). Regenerate with
``python scripts/sync_terms_snapshot.py``; a test fails when they differ.
"""

import re
from pathlib import Path

LEGAL_DIR = Path(__file__).resolve().parent
SNAPSHOT = LEGAL_DIR / "terms.html"
# Only present in a full checkout (the backend image has no frontend).
TERMS_TSX = LEGAL_DIR.parents[2] / "frontend" / "src" / "routes" / "terms.tsx"

HEADER = """{#- Terms of service as sent in the HeimPath Pass order confirmation (§312f(2) BGB).
    GENERATED from frontend/src/routes/terms.tsx: do not edit by hand. Run
    python scripts/sync_terms_snapshot.py after changing the terms page.
    Placeholders: offer, vat_note, example_pass, example_period, seller_name, seller_address, seller_email. -#}
"""

# JSX expressions on the page and the template placeholder for each.
EXPRESSIONS = {
    "offer": "{{ offer }}",
    "vatNote": "{{ vat_note }}",
    "examplePass": "{{ example_pass }}",
    "examplePeriod": "{{ example_period }}",
    "seller.name": "{{ seller_name }}",
    "seller.address": "{{ seller_address }}",
    "seller.email": "{{ seller_email }}",
}

_H3 = '<h3 style="font-size:14px;margin:16px 0 4px;">{}</h3>'
_SPACE = "\x00"  # stands in for JSX {" "} while whitespace is collapsed


def jsx_to_email_html(source: str) -> str:
    """The LegalSection blocks of terms.tsx as email HTML with placeholders.

    Raises ValueError for a JSX expression with no placeholder, so a new
    dynamic value cannot slip into the emailed terms unnoticed.
    """
    start = source.index("<LegalSection")
    end = source.rindex("</LegalSection>") + len("</LegalSection>")
    body = source[start:end]

    body = re.sub(r"\{/\*.*?\*/\}", "", body, flags=re.S)  # JSX comments
    body = body.replace('{" "}', _SPACE)
    body = re.sub(
        r"href=\{`mailto:\$\{seller\.email\}`\}",
        'href="mailto:{{ seller_email }}"',
        body,
    )

    def expression(match: re.Match[str]) -> str:
        name = match.group(1).strip()
        if name not in EXPRESSIONS:
            raise ValueError(f"terms.tsx: no email placeholder for {{{name}}}")
        return EXPRESSIONS[name]

    body = re.sub(r"(?<!\{)\{([^{}]+)\}(?!\})", expression, body)
    body = re.sub(
        r'<LegalSection\s+title="([^"]+)"\s*>', lambda m: _H3.format(m.group(1)), body
    )
    body = body.replace("</LegalSection>", "")
    # Drop styling and test attributes; keep href.
    body = re.sub(r'\s+(?:className|data-testid)="[^"]*"', "", body)
    body = re.sub(r"<([a-z0-9]+)\s*>", r"<\1>", body)
    body = re.sub(r'"\s+>', '">', body)
    # JSX whitespace: a run with a line break next to a tag disappears,
    # between two pieces of text it becomes one space.
    body = re.sub(r"(?<=>)\s*\n\s*|\s*\n\s*(?=<)", "", body)
    body = re.sub(r"\s*\n\s*", " ", body)
    body = body.replace(_SPACE, " ")
    return body.strip() + "\n"


def render_snapshot(source: str) -> str:
    """The full terms.html for a terms.tsx source."""
    return HEADER + jsx_to_email_html(source)
