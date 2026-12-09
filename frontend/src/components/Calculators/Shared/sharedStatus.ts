/**
 * Shared Status
 * Maps a share id and its query state onto the shared page's display state.
 */

import type { SharedResultStatus } from "./SharedResultPage"

/******************************************************************************
                              Functions
******************************************************************************/

/** Display state for a shared result query. */
export function getSharedStatus(query: {
  isValidId: boolean
  isLoading: boolean
  hasData: boolean
}): SharedResultStatus {
  if (!query.isValidId) return "not-found"
  if (query.isLoading) return "loading"
  return query.hasData ? "ready" : "not-found"
}
