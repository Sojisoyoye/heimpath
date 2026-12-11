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
 * a malformed id. Served by the backend: VITE_API_URL when set, otherwise
 * the page's own origin (API behind the same host). Without either (server
 * render, no API URL) there is no dynamic image; never a guessed host.
 */
export function buildShareOgImageUrl(
  kind: OgImageShareKind,
  shareId: string,
): string | undefined {
  if (!isValidShareId(shareId)) return undefined
  const apiOrigin =
    import.meta.env.VITE_API_URL || globalThis.location?.origin || undefined
  if (!apiOrigin) return undefined
  return `${apiOrigin.replace(/\/+$/, "")}${PATHS.OG_IMAGES[kind](shareId)}`
}

/**
 * Public URL the footer share links pass on: the current page, or the
 * homepage on /shared/... pages so a private share link is not passed on.
 * Uses the site being browsed, so staging shares staging and production
 * shares production; SITE_URL only when rendering without a browser.
 */
export function footerShareUrl(pathname: string): string {
  const origin = globalThis.location?.origin ?? SITE_URL
  if (pathname.startsWith("/shared/")) return `${origin}/`
  const path = pathname.replace(/\/+$/, "")
  return `${origin}${path || "/"}`
}
