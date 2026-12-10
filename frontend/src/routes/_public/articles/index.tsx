/**
 * Articles List Page
 * Browse and search the content library
 */

import { createFileRoute } from "@tanstack/react-router"
import { BookOpen, Search } from "lucide-react"
import { useTranslation } from "react-i18next"
import { seoMeta } from "@/common/seo"
import { validateSearchTabQuery } from "@/common/utils"
import { ArticleList, ArticleSearch } from "@/components/Articles"
import { LearnBreadcrumb } from "@/components/Common/LearnBreadcrumb"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useTabQueryNavigation } from "@/hooks"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_public/articles/")({
  component: ArticlesPage,
  validateSearch: validateSearchTabQuery,
  head: () =>
    seoMeta({
      title: i18next.t("learn:articles.metaTitle"),
      description: i18next.t("learn:articles.metaDescription"),
      path: "/articles",
      image: "articles",
    }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Articles listing page. */
function ArticlesPage() {
  const { t } = useTranslation("learn")
  const { tab, q } = Route.useSearch()
  const { activeTab, handleTabChange, handleQueryChange } =
    useTabQueryNavigation("/articles", { tab, q })

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <LearnBreadcrumb items={[{ label: t("breadcrumb.articles") }]} />
      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight">
          {t("articles.title")}
        </h1>
        <p className="text-lg text-muted-foreground">
          {t("articles.subtitle")}
        </p>
      </header>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList>
          <TabsTrigger value="browse" className="gap-2">
            <BookOpen className="h-4 w-4" />
            {t("common.browse")}
          </TabsTrigger>
          <TabsTrigger value="search" className="gap-2">
            <Search className="h-4 w-4" />
            {t("common.search")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="browse" className="mt-6">
          <ArticleList showCategoryFilter pageSize={12} />
        </TabsContent>

        <TabsContent value="search" className="mt-6">
          <ArticleSearch initialQuery={q} onQueryChange={handleQueryChange} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default ArticlesPage
