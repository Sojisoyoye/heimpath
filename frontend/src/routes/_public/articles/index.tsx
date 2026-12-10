/**
 * Articles List Page
 * Browse and search the content library
 */

import { createFileRoute } from "@tanstack/react-router"
import { BookOpen, Search } from "lucide-react"
import { seoMeta } from "@/common/seo"
import { validateSearchTabQuery } from "@/common/utils"
import { ArticleList, ArticleSearch } from "@/components/Articles"
import { LearnBreadcrumb } from "@/components/Common/LearnBreadcrumb"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useTabQueryNavigation } from "@/hooks"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_public/articles/")({
  component: ArticlesPage,
  validateSearch: validateSearchTabQuery,
  head: () =>
    seoMeta({
      title: "Content Library - HeimPath",
      description:
        "In-depth guides to buying property in Germany as a foreigner — the buying process, costs and taxes, regulations, and common pitfalls.",
      path: "/articles",
      image: "articles",
    }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Articles listing page. */
function ArticlesPage() {
  const { tab, q } = Route.useSearch()
  const { activeTab, handleTabChange, handleQueryChange } =
    useTabQueryNavigation("/articles", { tab, q })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <LearnBreadcrumb items={[{ label: "Articles" }]} />
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <BookOpen className="h-6 w-6" />
          Content Library
        </h1>
        <p className="text-muted-foreground">
          In-depth guides to buying property in Germany
        </p>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList>
          <TabsTrigger value="browse" className="gap-2">
            <BookOpen className="h-4 w-4" />
            Browse
          </TabsTrigger>
          <TabsTrigger value="search" className="gap-2">
            <Search className="h-4 w-4" />
            Search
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
