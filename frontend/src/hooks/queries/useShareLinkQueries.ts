/**
 * Share Link Query Hooks
 * Read a saved calculation's share id from the cached saved list, so every
 * share control for the same record shows the same state.
 */

import { skipToken, useQuery } from "@tanstack/react-query"

import type { CalculationShareKind } from "@/common/utils/shareLinks"
import { SHARE_LIST_KEYS } from "@/query/shareLinkKeys"

/******************************************************************************
                              Types
******************************************************************************/

/** Shape shared by all saved lists. */
export interface IShareableList {
  data: { id: string; shareId?: string | null }[]
}

/******************************************************************************
                              Hooks
******************************************************************************/

/**
 * Share id of a record as the cached saved list has it: a string when
 * shared, null when not, undefined when the record is not in a cached list
 * (e.g. just saved and the list has not refetched yet). Never fetches.
 */
export function useCachedShareId(
  kind: CalculationShareKind,
  recordId: string,
): string | null | undefined {
  const { data } = useQuery({
    queryKey: SHARE_LIST_KEYS[kind][0],
    queryFn: skipToken,
    select: (list: IShareableList) =>
      list.data.find((record) => record.id === recordId),
  })
  if (!data) return undefined
  return data.shareId ?? null
}
