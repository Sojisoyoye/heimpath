/**
 * Shared Results Layout
 * Parent of the public, read-only `/shared/...` pages for saved calculations.
 * No auth guard: recipients of a share link may not have an account.
 * Every page below is noindex — shared results are private links, not content.
 */

import { createFileRoute, Outlet } from "@tanstack/react-router"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/shared")({
  component: SharedLayout,
  head: () => ({
    meta: [{ name: "robots", content: "noindex, nofollow" }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Pass-through layout for shared result pages. */
function SharedLayout() {
  return <Outlet />
}

/******************************************************************************
                              Export
******************************************************************************/

export default SharedLayout
