/**
 * Learn hub
 * One place for the reading content: laws, glossary, articles, city guides
 * and the mortgage and bank account guides. Links reuse the existing routes;
 * switched-off guides drop out.
 */

import { createFileRoute } from "@tanstack/react-router"
import { Search } from "lucide-react"
import { useState } from "react"

import { isPathEnabled } from "@/common/constants/features"
import { NavCard } from "@/components/Common/NavCard"
import { GlobalSearchDialog } from "@/components/Search"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/learn")({
  component: LearnPage,
  staticData: { shellWidth: "narrow" },
  head: () => ({
    meta: [{ title: "Learn - HeimPath" }],
  }),
})

/******************************************************************************
                              Constants
******************************************************************************/

interface ILearnLink {
  title: string
  description: string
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
  {
    title: "Laws",
    description:
      "German property law explained in English, from the notary to the land register.",
    to: "/laws",
  },
  {
    title: "Glossary",
    description: "The German words you will meet in listings and contracts.",
    to: "/glossary",
  },
  {
    title: "Articles",
    description: "Longer guides to buying, financing and renting out a flat.",
    to: "/articles",
  },
  {
    title: "City guides",
    description: "Prices, rents and transfer tax for the main German cities.",
    to: "/guides",
  },
  {
    title: "Mortgage guide",
    description: "How German banks lend to foreign buyers, step by step.",
    to: "/mortgage-guide",
  },
  {
    title: "Bank account guide",
    description: "Opening a German bank account before you buy.",
    to: "/bank-account-guide",
  },
  {
    title: "Saved laws",
    description: "The laws you bookmarked.",
    to: "/laws/bookmarks",
  },
]

/******************************************************************************
                              Components
******************************************************************************/

/** Quiet search field that opens the law and article search. */
function LearnSearch() {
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
        Search laws and articles
      </button>
      <GlobalSearchDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

/** Default component. List of the reading sections. */
function LearnPage() {
  const links = LEARN_LINKS.filter((link) => isPathEnabled(link.to))

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight">Learn</h1>
        <p className="text-lg text-muted-foreground">
          Laws, words and guides for buying a flat in Germany.
        </p>
      </header>
      <div>
        <LearnSearch />
        <ul className="mt-6 border-t" data-testid="learn-links">
          {links.map((link) => (
            <li key={link.to}>
              <NavCard
                layout="row"
                title={link.title}
                description={link.description}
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
