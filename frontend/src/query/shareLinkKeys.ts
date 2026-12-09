/**
 * Share link query keys
 * Where the share id of each kind of saved calculation lives in the query
 * cache: the saved lists (which carry `shareId`) and the public views.
 */

import type { QueryKey } from "@tanstack/react-query"

import type { CalculationShareKind } from "@/common/utils/shareLinks"
import { queryKeys } from "./queryKeys"

/******************************************************************************
                              Constants
******************************************************************************/

/** Saved lists per kind; prefixes, so they also match per-step lists. */
export const SHARE_LIST_KEYS: Record<CalculationShareKind, QueryKey[]> = {
  "hidden-costs": [queryKeys.calculators.hiddenCostsList()],
  financing: [queryKeys.financing.eligibilityList()],
  ownership: [queryKeys.calculators.ownershipComparisonList()],
  evaluation: [
    queryKeys.calculators.propertyEvaluationList(),
    [...queryKeys.calculators.all, "propertyEvaluationStep"],
  ],
}

/** Prefix of the cached public views (`/shared/...` pages) per kind. */
export const SHARE_PUBLIC_KEY_PREFIXES: Record<CalculationShareKind, QueryKey> =
  {
    "hidden-costs": [...queryKeys.calculators.all, "hiddenCostsShare"],
    financing: [...queryKeys.financing.all, "eligibilityShare"],
    ownership: [...queryKeys.calculators.all, "ownershipComparisonShare"],
    evaluation: [...queryKeys.calculators.all, "propertyEvaluationShare"],
  }
