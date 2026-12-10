/**
 * Refetch the saved evaluations when the user's access tier changes (a pass
 * bought or ended): the list's red-flag counts depend on it.
 */

import { useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef } from "react"

import { queryKeys } from "@/query/queryKeys"

/** Invalidate the evaluation list whenever `tier` changes after first load. */
function useRefetchOnTierChange(tier: string | undefined) {
  const queryClient = useQueryClient()
  const previous = useRef(tier)

  useEffect(() => {
    if (tier === undefined) return
    if (previous.current !== undefined && previous.current !== tier) {
      queryClient.invalidateQueries({
        queryKey: queryKeys.calculators.propertyEvaluationList(),
      })
    }
    previous.current = tier
  }, [tier, queryClient])
}

export { useRefetchOnTierChange }
