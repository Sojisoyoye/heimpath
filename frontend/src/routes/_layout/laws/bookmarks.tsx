/**
 * Bookmarks Page
 * Displays user's bookmarked laws
 */

import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { LearnBreadcrumb } from "@/components/Common/LearnBreadcrumb"
import { BookmarksList } from "@/components/Legal"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/laws/bookmarks")({
  component: BookmarksPage,
  head: () => ({
    meta: [{ title: i18next.t("learn:bookmarks.metaTitle") }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Bookmarks page. */
function BookmarksPage() {
  const { t } = useTranslation("learn")

  return (
    <div className="space-y-6">
      <div>
        <LearnBreadcrumb
          items={[
            { label: t("breadcrumb.laws"), to: "/laws" },
            { label: t("breadcrumb.savedLaws") },
          ]}
        />
        <h1 className="text-2xl font-bold">{t("bookmarks.title")}</h1>
        <p className="text-muted-foreground">{t("bookmarks.subtitle")}</p>
      </div>

      <BookmarksList />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default BookmarksPage
