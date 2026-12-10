"""Turn the /terms page text into the terms emailed with each order (#312).

The English terms text (``terms.sections`` in
frontend/src/i18n/locales/en/legal.json, rendered by the /terms page) is the
one source of the wording. ``sections_to_email_html`` converts its sections
into the jinja template app/legal/terms.html, with placeholders for the values
the page reads from the API (price, VAT wording, seller details). Regenerate
with ``python scripts/sync_terms_snapshot.py``; a test fails when they differ.
"""

import html
import json
import re
from pathlib import Path
from typing import Any

LEGAL_DIR = Path(__file__).resolve().parent
SNAPSHOT = LEGAL_DIR / "terms.html"
# Only present in a full checkout (the backend image has no frontend).
TERMS_SOURCE = (
    LEGAL_DIR.parents[2] / "frontend" / "src" / "i18n" / "locales" / "en" / "legal.json"
)

HEADER = """{#- Terms of service as sent in the HeimPath Pass order confirmation (§312f(2) BGB).
    GENERATED from frontend/src/i18n/locales/en/legal.json (terms.sections): do not
    edit by hand. Run python scripts/sync_terms_snapshot.py after changing the terms.
    Placeholders: offer, vat_note, example_pass, example_period, seller_name, seller_address, seller_email. -#}
"""

# Interpolation values on the page and the template placeholder for each.
EXPRESSIONS = {
    "offer": "{{ offer }}",
    "vatNote": "{{ vat_note }}",
    "examplePass": "{{ example_pass }}",
    "examplePeriod": "{{ example_period }}",
    "sellerName": "{{ seller_name }}",
    "sellerAddress": "{{ seller_address }}",
    "sellerEmail": "{{ seller_email }}",
}

_H3 = '<h3 style="font-size:14px;margin:16px 0 4px;">{}</h3>'
# Inline tags of the page (see frontend LegalContent.tsx) as email HTML.
_TAGS = {
    "b": "<strong>{}</strong>",
    "label": "<strong>{}</strong>",
    "mail": '<a href="mailto:{}">{}</a>',
    "sellerMail": '<a href="mailto:{}">{}</a>',
}
_INLINE = re.compile(r"<br/>|<(\w+)>(.*?)</\1>")
_VALUE = re.compile(r"\{\{\s*([^{}]+?)\s*\}\}")


def _text(raw: str) -> str:
    """Escaped text with i18next values replaced by jinja placeholders."""

    def value(match: re.Match[str]) -> str:
        name = match.group(1)
        if name not in EXPRESSIONS:
            raise ValueError(f"terms: no email placeholder for {{{{{name}}}}}")
        return EXPRESSIONS[name]

    return _VALUE.sub(value, html.escape(raw, quote=False))


def _rich(raw: str) -> str:
    """A text with the page's inline tags as email HTML."""
    out: list[str] = []
    last = 0
    for match in _INLINE.finditer(raw):
        out.append(_text(raw[last : match.start()]))
        tag, inner = match.group(1), match.group(2)
        if tag is None:
            out.append("<br>")
        elif tag in ("mail", "sellerMail"):
            out.append(_TAGS[tag].format(_text(inner), _text(inner)))
        else:
            out.append(_TAGS.get(tag, "{}").format(_text(inner)))
        last = match.end()
    out.append(_text(raw[last:]))
    return "".join(out)


def _list(items: list[str]) -> str:
    return "<ul>" + "".join(f"<li>{_rich(item)}</li>" for item in items) + "</ul>"


def _block(block: str | dict[str, Any]) -> str:
    """One block of a section (paragraph, lead, list, form) as email HTML."""
    if isinstance(block, str):
        return f"<p>{_rich(block)}</p>"
    if "lead" in block:
        return f"<p>{_rich(block['lead'])}</p>"
    if "list" in block:
        return _list(block["list"])
    if "form" in block:
        form = block["form"]
        paragraphs = "".join(f"<p>{_rich(p)}</p>" for p in form["paragraphs"])
        return (
            f"<div><p>{_rich(form['title'])}</p>{paragraphs}"
            f"{_list(form['fields'])}<p>{_rich(form['note'])}</p></div>"
        )
    if "text" in block:
        return f"<p>{_rich(block['text'])}</p>"
    raise ValueError(f"terms: unknown block {sorted(block)}")


def sections_to_email_html(sections: list[dict[str, Any]]) -> str:
    """The terms sections as email HTML with placeholders.

    Raises ValueError for a value with no placeholder, so a new dynamic value
    cannot slip into the emailed terms unnoticed.
    """
    body = "".join(
        _H3.format(_text(section["title"]))
        + "".join(_block(block) for block in section["blocks"])
        for section in sections
    )
    return body + "\n"


def render_snapshot(source: str) -> str:
    """The full terms.html for the English legal.json source."""
    sections = json.loads(source)["terms"]["sections"]
    return HEADER + sections_to_email_html(sections)
