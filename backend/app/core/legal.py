"""Legal compliance constants.

German law reserves legal services (Rechtsdienstleistungen, §2 RDG) and
assistance in tax matters (Hilfeleistung in Steuersachen, §§1–2 StBerG) to
licensed professionals. Every AI analysis response carries this disclaimer so
it survives copy, share and export.

The text is the frontend `combined` disclaimer body followed by the
`AI_OUTPUT_NOTICE` sentence (frontend/src/common/constants/legalDisclaimer.ts).
Keep both files identical when changing the wording.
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
