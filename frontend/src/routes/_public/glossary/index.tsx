/**
 * Glossary List Page
 * Browse and search German real estate terminology
 */

import { createFileRoute } from "@tanstack/react-router"
import { Languages, Search } from "lucide-react"
import { useTranslation } from "react-i18next"
import { seoMeta } from "@/common/seo"
import { validateSearchTabQuery } from "@/common/utils"
import { LearnBreadcrumb } from "@/components/Common/LearnBreadcrumb"
import { GlossaryList, GlossarySearch } from "@/components/Glossary"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useTabQueryNavigation } from "@/hooks"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_public/glossary/")({
  component: GlossaryPage,
  validateSearch: validateSearchTabQuery,
  head: () =>
    seoMeta({
      title: i18next.t("learn:glossary.metaTitle"),
      description: i18next.t("learn:glossary.metaDescription"),
      path: "/glossary",
      image: "glossary",
    }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Glossary listing page. */
function GlossaryPage() {
  const { t } = useTranslation("learn")
  const { tab, q } = Route.useSearch()
  const { activeTab, handleTabChange, handleQueryChange } =
    useTabQueryNavigation("/glossary", { tab, q })

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <LearnBreadcrumb items={[{ label: t("breadcrumb.glossary") }]} />
      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight">
          {t("glossary.title")}
        </h1>
        <p className="text-lg text-muted-foreground">
          {t("glossary.subtitle")}
        </p>
      </header>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList>
          <TabsTrigger value="browse" className="gap-2">
            <Languages className="h-4 w-4" />
            {t("common.browse")}
          </TabsTrigger>
          <TabsTrigger value="search" className="gap-2">
            <Search className="h-4 w-4" />
            {t("common.search")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="browse" className="mt-6">
          <GlossaryList showCategoryFilter pageSize={21} />
        </TabsContent>

        <TabsContent value="search" className="mt-6">
          <GlossarySearch initialQuery={q} onQueryChange={handleQueryChange} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default GlossaryPage
