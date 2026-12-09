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
import type { IShareableList } from "@/hooks/queries/useShareLinkQueries"
import {
  SHARE_LIST_KEYS,
  SHARE_PUBLIC_KEY_PREFIXES,
} from "@/query/shareLinkKeys"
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

/**
 * Write the new share id into every cached saved list right away (so all
 * controls for the record agree), then refetch the lists.
 */
function updateCachedShareId(
  queryClient: QueryClient,
  { kind, id }: IShareLinkTarget,
  shareId: string | null,
) {
  for (const queryKey of SHARE_LIST_KEYS[kind]) {
    queryClient.setQueriesData<IShareableList>({ queryKey }, (list) =>
      list
        ? {
            ...list,
            data: list.data.map((record) =>
              record.id === id ? { ...record, shareId } : record,
            ),
          }
        : list,
    )
    queryClient.invalidateQueries({ queryKey })
  }
}

/******************************************************************************
                              Hooks
******************************************************************************/

/** Create (or fetch the existing) share link; resolves to the share id. */
export function useCreateShareLink() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ kind, id }: IShareLinkTarget) =>
      CalculatorService.createShareLink(kind, id),
    onSuccess: (shareId, target) =>
      updateCachedShareId(queryClient, target, shareId),
  })
}

/** Revoke a share link; the public page returns "not found" afterwards. */
export function useRevokeShareLink() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ kind, id }: IShareLinkTarget) =>
      CalculatorService.revokeShareLink(kind, id),
    onSuccess: (_data, target) => {
      updateCachedShareId(queryClient, target, null)
      // Drop cached public views so the owner never sees a revoked page
      queryClient.removeQueries({
        queryKey: SHARE_PUBLIC_KEY_PREFIXES[target.kind],
      })
    },
  })
}
