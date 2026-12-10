/**
 * Bookmarks Page
 * Displays user's bookmarked laws
 */

import { createFileRoute } from "@tanstack/react-router"
import { LearnBreadcrumb } from "@/components/Common/LearnBreadcrumb"
import { BookmarksList } from "@/components/Legal"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/laws/bookmarks")({
  component: BookmarksPage,
  head: () => ({
    meta: [{ title: "Saved laws - HeimPath" }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Bookmarks page. */
function BookmarksPage() {
  return (
    <div className="space-y-6">
      <div>
        <LearnBreadcrumb
          items={[{ label: "Laws", to: "/laws" }, { label: "Saved laws" }]}
        />
        <h1 className="text-2xl font-bold">Saved laws</h1>
        <p className="text-muted-foreground">
          Laws you've saved for quick reference
        </p>
      </div>

      <BookmarksList />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default BookmarksPage
