import type { AnyRouter } from "@tanstack/react-router"

/******************************************************************************
                              Constants
******************************************************************************/

/** Reported for paths that match no route (e.g. typos, stale links). */
export const NOT_FOUND_ROUTE = "/404"

/******************************************************************************
                              Functions
******************************************************************************/

/**
 * Resolve a pathname to its route template, e.g. "/journeys/abc" to
 * "/journeys/$journeyId". Matching is case-insensitive, like navigation.
 * Returns NOT_FOUND_ROUTE when no route matches the whole path, so the
 * result never contains a raw path segment (IDs, share tokens, typos).
 */
export function resolveRouteTemplate(
  router: AnyRouter,
  pathname: string,
): string {
  try {
    const [, rawParams, route] = router.getMatchedRoutes(pathname)
    // A fuzzy match leaves the unmatched rest of the path in "**".
    if (!route || rawParams["**"]) return NOT_FOUND_ROUTE
    const template: string = route.fullPath
    return template === "/" ? template : template.replace(/\/+$/, "")
  } catch {
    return NOT_FOUND_ROUTE
  }
}
