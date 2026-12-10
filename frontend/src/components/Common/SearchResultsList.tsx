/**
 * Search Results List Component
 * Shared loading/error/count/empty-state wrapper for search pages
 */

import { Loader2 } from "lucide-react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

/** The kind of content searched; picks the result count wording. */
type SearchEntity = "law" | "term" | "article"

interface IProps {
  isLoading: boolean
  error: unknown
  count: number | undefined
  entityLabel: SearchEntity
  debouncedQuery: string
  children: ReactNode
}

/******************************************************************************
                              Components
******************************************************************************/

/** Shared search results container with loading, error, count, and empty states. */
function SearchResultsList(props: Readonly<IProps>) {
  const { isLoading, error, count, entityLabel, debouncedQuery, children } =
    props
  const { t } = useTranslation("learn")

  const hasData = count !== undefined

  return (
    <div className="space-y-4">
      {isLoading && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          <span className="ml-2 text-muted-foreground">
            {t("common.searchUi.searching")}
          </span>
        </div>
      )}

      {!!error && (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-center">
          <p className="text-sm text-destructive">
            {t("common.searchUi.error")}
          </p>
        </div>
      )}

      {hasData && !isLoading && (
        <>
          <p className="text-sm text-muted-foreground">
            {count === 0
              ? t("common.searchUi.noResults")
              : t(`common.searchUi.found.${entityLabel}`, { count })}
          </p>

          {count > 0 && children}

          {count === 0 && (
            <div className="py-8 text-center">
              <p className="text-muted-foreground">
                {t(`common.searchUi.noneFor.${entityLabel}`, {
                  query: debouncedQuery,
                })}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {t("common.searchUi.tryDifferent")}
              </p>
            </div>
          )}
        </>
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export type { SearchEntity }
export { SearchResultsList }
