/**
 * Legal disclaimer copy (RDG / StBerG)
 *
 * German law reserves legal services (Rechtsdienstleistungen, §2 RDG) and
 * assistance in tax matters (Hilfeleistung in Steuersachen, §§1–2 StBerG) to
 * licensed professionals. Every surface that explains contracts, laws, tax or
 * financing figures must show this copy.
 * Single source of truth — do not inline disclaimer text elsewhere.
 * Keep `combined` in sync with LEGAL_DISCLAIMER_TEXT in backend/app/core/legal.py.
 */

/******************************************************************************
                              Types
******************************************************************************/

export type LegalDisclaimerVariant = "legal" | "tax" | "financial" | "combined"

interface ILegalDisclaimerCopy {
  title: string
  body: string
}

/******************************************************************************
                              Constants
******************************************************************************/

export const LEGAL_DISCLAIMER_COPY: Record<
  LegalDisclaimerVariant,
  ILegalDisclaimerCopy
> = {
  legal: {
    title: "General information, not legal advice",
    body: "HeimPath provides general educational information only. It is not a legal service (Rechtsdienstleistung, §2 RDG) and does not replace a Notar or Rechtsanwalt. Always have contracts and legal questions reviewed by a qualified professional.",
  },
  tax: {
    title: "Estimates only, not tax advice",
    body: "Figures are estimates for general educational purposes only. They are not assistance in tax matters (Hilfeleistung in Steuersachen, StBerG) and do not replace a Steuerberater. Consult a qualified tax advisor for your individual situation.",
  },
  financial: {
    title: "Estimates only, not financing advice",
    body: "Figures are estimates for general educational purposes only. They are not investment or financing advice and do not replace a bank or an independent mortgage adviser. Actual terms depend on your lender and individual situation.",
  },
  combined: {
    title: "General information, not legal or tax advice",
    body: "HeimPath provides general educational information only. It is not a legal service (Rechtsdienstleistung, §2 RDG) or assistance in tax matters (Hilfeleistung in Steuersachen, StBerG) and does not replace a Notar, Rechtsanwalt or Steuerberater. Figures are estimates. Consult a qualified professional for your individual situation.",
  },
}

/** Extra sentence shown alongside AI-generated translations and analyses. */
export const AI_OUTPUT_NOTICE =
  "AI-generated translations and analyses may contain errors or omissions. The original German document is legally binding."

/** One-line financing disclaimer used in copied affordability estimates. */
export const FINANCIAL_EXPORT_DISCLAIMER_TEXT =
  "Estimates only, not financing or investment advice. Actual offers depend on the bank's credit assessment. Does not replace a bank or independent mortgage adviser."

/** One-line disclaimer used in generated PDF footers and copied text. */
export const PDF_DISCLAIMER_TEXT =
  "General information only, not a legal service (RDG) or tax assistance (StBerG). Does not replace a Notar, Rechtsanwalt or Steuerberater. Figures are estimates."
