/**
 * Share link notices
 * Shown next to "Create share link": exactly what a link makes public.
 * Keep each text in sync with the backend's *PublicResponse schema.
 */

import type { CalculationShareKind } from "@/common/utils/shareLinks"

/******************************************************************************
                              Constants
******************************************************************************/

export const SHARE_NOTICES: Record<CalculationShareKind, string> = {
  "hidden-costs":
    "Anyone with this link can see this calculation's name, the purchase price, state, property type, the options you chose and the full cost breakdown. Nothing from your account is shown.",
  financing:
    "Anyone with this link can see this assessment's name, your overall eligibility score and likelihood, and your max loan estimate as a €50k range. Your income, debts, SCHUFA rating, residency, employment, score breakdown, exact loan estimate and document checklist are not shown.",
  ownership:
    "Anyone with this link can see this comparison's name, the recommendation, the breakeven year and the projected rental income, exit tax, exit proceeds and total wealth for both structures. Your number of properties, portfolio value, rent and personal tax rate are not shown, but the euro figures reflect the size of your portfolio.",
  evaluation:
    "Anyone with this link can see this evaluation's name, the size and purchase price, closing costs, rent, running costs, loan share, interest rate, monthly loan payment, rental yield and cashflow before tax. The address, your income, your tax rate and all after-tax results are not shown.",
}
