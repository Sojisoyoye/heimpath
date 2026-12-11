/**
 * Retry policy for public share lookups.
 */

import { ApiError } from "@/client"

/** Retry share lookups on network/server errors, never on a 404 (revoked). */
export function retryUnlessNotFound(
  failureCount: number,
  error: Error,
): boolean {
  if (error instanceof ApiError && error.status === 404) return false
  return failureCount < 2
}
