/**
 * Share Links
 * Builds public share URLs for saved calculations and validates share ids.
 */

import { SITE_URL } from "@/common/seo"
import { PATHS } from "@/services/common/Paths"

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

/** Shared calculations with a dynamic share image. */
export type OgImageShareKind = keyof typeof PATHS.OG_IMAGES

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

/**
 * Absolute URL of the share image of a shared calculation, or undefined for
 * a malformed id. Served by the backend, so it uses the API origin (the
 * site origin when the API is same-origin).
 */
export function buildShareOgImageUrl(
  kind: OgImageShareKind,
  shareId: string,
): string | undefined {
  if (!isValidShareId(shareId)) return undefined
  const apiOrigin = import.meta.env.VITE_API_URL || SITE_URL
  return `${apiOrigin.replace(/\/+$/, "")}${PATHS.OG_IMAGES[kind](shareId)}`
}
