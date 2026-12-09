/**
 * Share Links
 * Builds public share URLs for saved calculations and validates share ids.
 */

/******************************************************************************
                              Types
******************************************************************************/

/** Saved calculations whose owner can create and revoke a share link. */
export type CalculationShareKind =
  | "hidden-costs"
  | "financing"
  | "ownership"
  | "evaluation"

export type ShareKind = CalculationShareKind

/******************************************************************************
                              Constants
******************************************************************************/

/** Backend share ids are `secrets.token_urlsafe(8)`, stored as String(12). */
const SHARE_ID_PATTERN = /^[A-Za-z0-9_-]{1,32}$/

/******************************************************************************
                              Functions
******************************************************************************/

/**
 * True when the value looks like a backend share id. Ids are checked before
 * they reach an API path so a crafted link cannot steer the request
 * elsewhere (e.g. `../`).
 */
export function isValidShareId(shareId: string): boolean {
  return SHARE_ID_PATTERN.test(shareId)
}

/** Absolute URL of the public page for a saved calculation. */
export function buildShareUrl(kind: ShareKind, shareId: string): string {
  return `${globalThis.location.origin}/shared/${kind}/${encodeURIComponent(shareId)}`
}
