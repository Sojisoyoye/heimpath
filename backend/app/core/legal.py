"""Legal compliance constants.

German law reserves legal services (Rechtsdienstleistungen, §2 RDG) and
assistance in tax matters (Hilfeleistung in Steuersachen, §§1–2 StBerG) to
licensed professionals. Every AI analysis response carries this disclaimer so
it survives copy, share and export.

The text is the frontend English `variants.combined.body` followed by the
`aiOutput` sentence (frontend/src/i18n/locales/en/disclaimer.json).
Keep both files identical when changing the wording. English only: the
German frontend copy (locales/de/disclaimer.json) has no backend twin yet.
"""

# The frontend `combined` disclaimer body. Also printed in marketing emails.
COMBINED_DISCLAIMER_TEXT = (
    "HeimPath provides general educational information only. It is not a legal "
    "service (Rechtsdienstleistung, §2 RDG) or assistance in tax matters "
    "(Hilfeleistung in Steuersachen, StBerG) and does not replace a Notar, "
    "Rechtsanwalt or Steuerberater. Figures are estimates. Consult a qualified "
    "professional for your individual situation."
)

LEGAL_DISCLAIMER_TEXT = (
    f"{COMBINED_DISCLAIMER_TEXT} AI-generated translations and "
    "analyses may contain errors or omissions. The original German document is "
    "legally binding."
)
