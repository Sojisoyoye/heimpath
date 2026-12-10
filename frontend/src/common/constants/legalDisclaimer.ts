/**
 * Legal disclaimer copy (RDG / StBerG)
 *
 * German law reserves legal services (Rechtsdienstleistungen, §2 RDG) and
 * assistance in tax matters (Hilfeleistung in Steuersachen, §§1–2 StBerG) to
 * licensed professionals. Every surface that explains contracts, laws, tax or
 * financing figures must show this copy.
 *
 * The on-screen copy (title and body per variant, the AI output notice) lives
 * in the `disclaimer` namespace: src/i18n/locales/<lang>/disclaimer.json.
 * Single source of truth — do not inline disclaimer text elsewhere.
 * Keep the English `variants.combined.body` and `aiOutput` in sync with
 * LEGAL_DISCLAIMER_TEXT in backend/app/core/legal.py (a backend test checks).
 */

import enDisclaimer from "@/i18n/locales/en/disclaimer.json"

/******************************************************************************
                              Types
******************************************************************************/

export type LegalDisclaimerVariant = "legal" | "tax" | "financial" | "combined"

/******************************************************************************
                              Constants
******************************************************************************/

/** Extra sentence shown alongside AI-generated translations and analyses
 * (English, for pages that are not translated yet). */
export const AI_OUTPUT_NOTICE = enDisclaimer.aiOutput

/** One-line financing disclaimer used in copied affordability estimates. */
export const FINANCIAL_EXPORT_DISCLAIMER_TEXT =
  "Estimates only, not financing or investment advice. Actual offers depend on the bank's credit assessment. Does not replace a bank or independent mortgage adviser."

/** One-line disclaimer used in generated PDF footers and copied text. */
export const PDF_DISCLAIMER_TEXT =
  "General information only, not a legal service (RDG) or tax assistance (StBerG). Does not replace a Notar, Rechtsanwalt or Steuerberater. Figures are estimates."
