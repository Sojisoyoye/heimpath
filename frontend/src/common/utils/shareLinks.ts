/**
 * Share Links
 * Builds public share URLs for saved calculations and maps the legacy
 * `/calculators?share=…` style links onto the public `/shared/…` pages.
 */

/******************************************************************************
                              Types
******************************************************************************/

export type ShareKind =
  | "hidden-costs"
  | "financing"
  | "ownership"
  | "evaluation"

interface ILegacyShareTarget {
  kind: ShareKind
  shareId: string
}

/******************************************************************************
                              Constants
******************************************************************************/

/** Backend share ids are `secrets.token_urlsafe(8)`, stored as String(12). */
const SHARE_ID_PATTERN = /^[A-Za-z0-9_-]{1,32}$/

/** Query params the old `/calculators` share links used, by share kind. */
const LEGACY_SHARE_PARAMS: ReadonlyArray<[string, ShareKind]> = [
  ["share", "hidden-costs"],
  ["financingShare", "financing"],
  ["ownershipShare", "ownership"],
]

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
 * Public share page for a legacy `/calculators?share=<id>` style link, or
 * null when the location is not one. Reads the raw query string because the
 * router's JSON-aware search parser can turn ids such as `123e4` into numbers.
 */
export function getLegacyShareTarget(location: {
  pathname: string
  searchStr: string
}): ILegacyShareTarget | null {
  if (location.pathname.replace(/\/$/, "") !== "/calculators") return null

  const params = new URLSearchParams(location.searchStr)
  for (const [param, kind] of LEGACY_SHARE_PARAMS) {
    const shareId = params.get(param)
    if (shareId) return { kind, shareId }
  }
  return null
}
