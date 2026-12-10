/**
 * Laws List Page
 * Browse and search German property laws
 */

import { createFileRoute, Link } from "@tanstack/react-router"
import { Scale, Search } from "lucide-react"
import { useTranslation } from "react-i18next"
import { seoMeta } from "@/common/seo"
import { PAGE_TITLE_CLASS } from "@/common/styles/typography"
import { validateSearchTabQuery } from "@/common/utils"
import { LearnBreadcrumb } from "@/components/Common/LearnBreadcrumb"
import { LawList, LawSearch } from "@/components/Legal"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useTabQueryNavigation } from "@/hooks"
import { isLoggedIn } from "@/hooks/useAuth"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_public/laws/")({
  component: LawsPage,
  validateSearch: validateSearchTabQuery,
  head: () =>
    seoMeta({
      title: i18next.t("learn:laws.metaTitle"),
      description: i18next.t("learn:laws.metaDescription"),
      path: "/laws",
      image: "laws",
    }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Laws listing page. */
function LawsPage() {
  const { t } = useTranslation("learn")
  const { tab, q } = Route.useSearch()
  const { activeTab, handleTabChange, handleQueryChange } =
    useTabQueryNavigation("/laws", { tab, q })

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <LearnBreadcrumb items={[{ label: t("breadcrumb.laws") }]} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <header className="space-y-1.5">
          <h1 className={PAGE_TITLE_CLASS}>{t("laws.title")}</h1>
          <p className="text-muted-foreground">{t("laws.subtitle")}</p>
        </header>
        {isLoggedIn() && (
          <Button variant="outline" asChild className="self-start shrink-0">
            <Link to="/laws/bookmarks">{t("laws.savedLaws")}</Link>
          </Button>
        )}
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList>
          <TabsTrigger value="browse" className="gap-2">
            <Scale className="h-4 w-4" />
            {t("common.browse")}
          </TabsTrigger>
          <TabsTrigger value="search" className="gap-2">
            <Search className="h-4 w-4" />
            {t("common.search")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="browse" className="mt-6">
          <LawList showCategoryFilter pageSize={12} />
        </TabsContent>

        <TabsContent value="search" className="mt-6">
          <LawSearch initialQuery={q} onQueryChange={handleQueryChange} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default LawsPage
