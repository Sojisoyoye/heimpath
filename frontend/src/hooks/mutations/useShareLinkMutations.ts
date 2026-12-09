/**
 * Share Link Mutation Hooks
 * Create and revoke opt-in share links of saved calculations.
 */

import {
  type QueryClient,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query"
import type { CalculationShareKind } from "@/common/utils/shareLinks"
import { queryKeys } from "@/query/queryKeys"
import { CalculatorService } from "@/services/CalculatorService"

/******************************************************************************
                              Types
******************************************************************************/

interface IShareLinkTarget {
  kind: CalculationShareKind
  id: string
}

/******************************************************************************
                              Functions
******************************************************************************/

/** Refresh the saved list (it carries `shareId`) and any cached public view. */
function invalidateShareQueries(
  queryClient: QueryClient,
  kind: CalculationShareKind,
) {
  const listKeys = {
    "hidden-costs": [queryKeys.calculators.hiddenCostsList()],
    financing: [queryKeys.financing.eligibilityList()],
    ownership: [queryKeys.calculators.ownershipComparisonList()],
    // Saved evaluations are listed per user and per journey step
    evaluation: [
      queryKeys.calculators.propertyEvaluationList(),
      [...queryKeys.calculators.all, "propertyEvaluationStep"],
    ],
  }[kind]
  for (const queryKey of listKeys) {
    queryClient.invalidateQueries({ queryKey })
  }
}

/** Create (or fetch the existing) share link; resolves to the share id. */
export function useCreateShareLink() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ kind, id }: IShareLinkTarget) =>
      CalculatorService.createShareLink(kind, id),
    onSuccess: (_shareId, { kind }) =>
      invalidateShareQueries(queryClient, kind),
  })
}

/** Revoke a share link; the public page returns "not found" afterwards. */
export function useRevokeShareLink() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ kind, id }: IShareLinkTarget) =>
      CalculatorService.revokeShareLink(kind, id),
    onSuccess: (_data, { kind }) => invalidateShareQueries(queryClient, kind),
  })
}
