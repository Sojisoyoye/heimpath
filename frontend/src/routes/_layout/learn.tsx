/**
 * Learn hub
 * One place for the reading content: laws, glossary, articles, city guides
 * and the mortgage and bank account guides. Links reuse the existing routes;
 * switched-off guides drop out.
 */

import { createFileRoute } from "@tanstack/react-router"
import { Search } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { isPathEnabled } from "@/common/constants/features"
import { PAGE_TITLE_CLASS } from "@/common/styles/typography"
import { NavCard } from "@/components/Common/NavCard"
import { GlobalSearchDialog } from "@/components/Search"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/learn")({
  component: LearnPage,
  staticData: { shellWidth: "narrow" },
  head: () => ({
    meta: [{ title: i18next.t("learn:hub.metaTitle") }],
  }),
})

/******************************************************************************
                              Constants
******************************************************************************/

interface ILearnLink {
  key:
    | "laws"
    | "glossary"
    | "articles"
    | "guides"
    | "mortgageGuide"
    | "bankAccountGuide"
    | "bookmarks"
  to:
    | "/laws"
    | "/laws/bookmarks"
    | "/glossary"
    | "/articles"
    | "/guides"
    | "/mortgage-guide"
    | "/bank-account-guide"
}

const LEARN_LINKS: readonly ILearnLink[] = [
  { key: "laws", to: "/laws" },
  { key: "glossary", to: "/glossary" },
  { key: "articles", to: "/articles" },
  { key: "guides", to: "/guides" },
  { key: "mortgageGuide", to: "/mortgage-guide" },
  { key: "bankAccountGuide", to: "/bank-account-guide" },
  { key: "bookmarks", to: "/laws/bookmarks" },
]

/******************************************************************************
                              Components
******************************************************************************/

/** Quiet search field that opens the law and article search. */
function LearnSearch() {
  const { t } = useTranslation("learn")
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-10 w-full items-center gap-2 rounded-lg border px-3 text-left text-sm text-ink-3 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        data-testid="learn-search"
      >
        <Search className="size-4" aria-hidden />
        {t("hub.search")}
      </button>
      <GlobalSearchDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

/** Default component. List of the reading sections. */
function LearnPage() {
  const { t } = useTranslation("learn")
  const links = LEARN_LINKS.filter((link) => isPathEnabled(link.to))

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header className="space-y-3">
        <h1 className={PAGE_TITLE_CLASS}>{t("hub.title")}</h1>
        <p className="text-lg text-muted-foreground">{t("hub.subtitle")}</p>
      </header>
      <div>
        <LearnSearch />
        <ul className="mt-6 border-t" data-testid="learn-links">
          {links.map((link) => (
            <li key={link.to}>
              <NavCard
                layout="row"
                title={t(`hub.links.${link.key}.title`)}
                description={t(`hub.links.${link.key}.description`)}
                to={link.to}
                headingLevel="h2"
              />
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default LearnPage
