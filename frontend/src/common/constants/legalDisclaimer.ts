/**
 * Legal disclaimer copy (RDG / StBerG)
 *
 * German law reserves legal services (Rechtsdienstleistungen, §2 RDG) and
 * assistance in tax matters (Hilfeleistung in Steuersachen, §§1–2 StBerG) to
 * licensed professionals. Every surface that explains contracts, laws, tax or
 * financing figures must show this copy.
 *
 * The copy (title and body per variant, the AI output notice, the line under
 * copied affordability estimates, the one-line PDF and print footer) lives in
 * the `disclaimer` namespace: src/i18n/locales/<lang>/disclaimer.json.
 * Single source of truth — do not inline disclaimer text elsewhere.
 * Keep the English `variants.combined.body` and `aiOutput` in sync with
 * LEGAL_DISCLAIMER_TEXT in backend/app/core/legal.py (a backend test checks).
 */

import i18next from "i18next"

/******************************************************************************
                              Types
******************************************************************************/

export type LegalDisclaimerVariant = "legal" | "tax" | "financial" | "combined"

/******************************************************************************
                              Functions
******************************************************************************/

/** One-line disclaimer for generated PDF and print footers, in the active
 * language. */
export function getPdfDisclaimerText(): string {
  return i18next.t("disclaimer:pdf")
}
