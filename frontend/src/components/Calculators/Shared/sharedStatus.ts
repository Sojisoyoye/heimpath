/**
 * Shared Status
 * Maps a share id and its query state onto the shared page's display state.
 */

import { ApiError } from "@/client"
import type { SharedResultStatus } from "./types"

/******************************************************************************
                              Functions
******************************************************************************/

/** True for a 404: unknown, revoked or deleted share link. */
export function isNotFoundError(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404
}

/** Display state for a shared result query. */
export function getSharedStatus(
  isValidId: boolean,
  query: {
    isLoading: boolean
    data?: unknown
    isError: boolean
    error: unknown
  },
): SharedResultStatus {
  if (!isValidId) return "not-found"
  if (query.isLoading) return "loading"
  if (query.data) return "ready"
  if (query.isError && !isNotFoundError(query.error)) return "error"
  return "not-found"
}
