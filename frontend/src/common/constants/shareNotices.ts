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
    "Anyone with this link can see this assessment's name, your eligibility score and its breakdown, loan estimates and document checklist. Your income, debts, SCHUFA rating and residency status are not shown, but the results are based on them: the max loan estimate reflects your income after debts.",
  ownership:
    "Anyone with this link can see this comparison's name, the recommendation, the breakeven year and the projected rental income, exit tax, exit proceeds and total wealth for both structures. Your number of properties, portfolio value, rent and personal tax rate are not shown, but the euro figures reflect the size of your portfolio.",
}
