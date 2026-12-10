/**
 * Bookmarks List Component
 * Displays user's bookmarked laws
 */

import { Link } from "@tanstack/react-router"
import { Bookmark, Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { cn } from "@/common/utils"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useBookmarks } from "@/hooks/queries"
import { LawCard } from "./LawCard"

interface IProps {
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Loading skeleton for bookmarks. */
function BookmarksListSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="space-y-3 rounded-lg border p-4">
          <div className="flex gap-2">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-5 w-24" />
          </div>
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-12 w-full" />
        </div>
      ))}
    </div>
  )
}

/** Empty state when no bookmarks. */
function EmptyState() {
  const { t } = useTranslation("learn")

  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <Bookmark className="h-5 w-5 text-primary" />
      <h2 className="mt-4 text-lg font-semibold">
        {t("bookmarks.emptyTitle")}
      </h2>
      <p className="mt-2 text-sm text-muted-foreground max-w-sm">
        {t("bookmarks.emptyBody")}
      </p>
      <Button asChild className="mt-4">
        <Link to="/laws">{t("bookmarks.browse")}</Link>
      </Button>
    </div>
  )
}

/** Default component. User's bookmarked laws list. */
function BookmarksList(props: IProps) {
  const { className } = props
  const { t } = useTranslation("learn")

  const { data, isLoading, error, isFetching } = useBookmarks()

  return (
    <div className={cn("space-y-6", className)}>
      {error && (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-center">
          <p className="text-sm text-destructive">{t("bookmarks.error")}</p>
        </div>
      )}

      {isLoading && <BookmarksListSkeleton />}

      {!isLoading &&
        !error &&
        data &&
        (data.data.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {t("bookmarks.count", { count: data.count })}
              {isFetching && (
                <Loader2 className="ml-2 inline h-4 w-4 animate-spin" />
              )}
            </p>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.data.map((bookmark) => (
                <LawCard
                  key={bookmark.id}
                  law={{ ...bookmark.law, isBookmarked: true }}
                />
              ))}
            </div>
          </>
        ))}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { BookmarksList }
