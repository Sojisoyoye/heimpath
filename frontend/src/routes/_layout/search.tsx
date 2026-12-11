/**
 * Search Results Page
 * Full search results with tabs for All / Laws / Articles
 */

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import { FileText, Scale, Search } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useGlobalSearch } from "@/hooks/queries/useSearchQueries"
import { i18next } from "@/i18n"
import type { SearchResultItem } from "@/models/search"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/search")({
  component: SearchPage,
  validateSearch: (search: Record<string, unknown>) => ({
    q: (search.q as string) || "",
  }),
  head: () => ({
    meta: [{ title: i18next.t("shell:search.page.metaTitle") }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

function ResultCard({ item }: Readonly<{ item: SearchResultItem }>) {
  const { t } = useTranslation("shell")
  const icon =
    item.resultType === "law" ? (
      <Scale className="h-5 w-5 shrink-0 text-muted-foreground" />
    ) : (
      <FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
    )

  const typeLabel =
    item.resultType === "law"
      ? t("search.page.typeLaw")
      : t("search.page.typeArticle")

  return (
    <Link
      to={item.urlPath}
      className="flex items-start gap-4 rounded-lg border p-4 transition-colors hover:bg-accent"
    >
      {icon}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="truncate font-medium">{item.title}</h3>
          <Badge variant="secondary" className="shrink-0">
            {typeLabel}
          </Badge>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{item.snippet}</p>
      </div>
    </Link>
  )
}

function LoadingSkeleton() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 3 }, (_, i) => (
        <div
          key={`skeleton-${i}`}
          className="flex items-start gap-4 rounded-lg border p-4"
        >
          <Skeleton className="h-5 w-5 shrink-0 rounded" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-full" />
          </div>
        </div>
      ))}
    </div>
  )
}

function EmptyState({ query }: Readonly<{ query: string }>) {
  const { t } = useTranslation("shell")
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <Search className="h-12 w-12 text-muted-foreground/50" />
      <h3 className="mt-4 text-lg font-medium">
        {t("search.page.emptyTitle")}
      </h3>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        {t("search.page.emptyBody", { query })}
      </p>
    </div>
  )
}

/** Search field of the page; submitting puts the query in the URL. */
function SearchForm({ query }: Readonly<{ query: string }>) {
  const { t } = useTranslation("shell")
  const navigate = useNavigate()
  const [value, setValue] = useState(query)

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const q = value.trim()
    if (q) navigate({ to: "/search", search: { q } })
  }

  return (
    <search className="mb-6 block">
      <form onSubmit={handleSubmit} className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={t("search.label")}
          aria-label={t("search.label")}
          className="h-10 pl-9"
          autoFocus={!query}
        />
      </form>
    </search>
  )
}

function SearchPage() {
  const { t } = useTranslation("shell")
  const { q } = Route.useSearch()
  const [activeTab, setActiveTab] = useState("all")
  const { data, isLoading } = useGlobalSearch(q)

  const laws = data?.laws ?? []
  const articles = data?.articles ?? []
  const allResults = [...laws, ...articles]

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">
          {t("search.page.title")}
        </h1>
        {q && (
          <p className="mt-1 text-muted-foreground">
            {isLoading
              ? t("search.page.searching")
              : t("search.page.results", {
                  count: data?.totalCount ?? 0,
                  query: q,
                })}
          </p>
        )}
      </div>

      <SearchForm key={q} query={q} />

      {!q && (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Search className="h-12 w-12 text-muted-foreground/50" />
          <h2 className="mt-4 text-lg font-medium">{t("search.label")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("search.page.promptBody")}
          </p>
        </div>
      )}

      {q && isLoading && <LoadingSkeleton />}

      {q && !isLoading && data?.totalCount === 0 && <EmptyState query={q} />}

      {q && !isLoading && data && data.totalCount > 0 && (
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="all">
              {t("search.page.tabAll", { n: allResults.length })}
            </TabsTrigger>
            <TabsTrigger value="laws">
              {t("search.page.tabLaws", { n: laws.length })}
            </TabsTrigger>
            <TabsTrigger value="articles">
              {t("search.page.tabArticles", { n: articles.length })}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="mt-4">
            <div className="space-y-3">
              {allResults.map((item) => (
                <ResultCard key={`${item.resultType}-${item.id}`} item={item} />
              ))}
            </div>
          </TabsContent>

          <TabsContent value="laws" className="mt-4">
            {laws.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {t("search.page.noLaws")}
              </p>
            ) : (
              <div className="space-y-3">
                {laws.map((item) => (
                  <ResultCard key={item.id} item={item} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="articles" className="mt-4">
            {articles.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {t("search.page.noArticles")}
              </p>
            ) : (
              <div className="space-y-3">
                {articles.map((item) => (
                  <ResultCard key={item.id} item={item} />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default SearchPage
