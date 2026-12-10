/**
 * Learn hub
 * One place for the reading content: laws, glossary, articles, city guides
 * and the mortgage and bank account guides. Links reuse the existing routes;
 * switched-off guides drop out.
 */

import { createFileRoute, Link } from "@tanstack/react-router"
import { ChevronRight, Search } from "lucide-react"
import { useState } from "react"

import { isPathEnabled } from "@/common/constants/features"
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
    <div>
      <h1 className="text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] md:text-[32px]">
        Learn
      </h1>
      <p className="mt-1.5 text-muted-foreground">
        Laws, words and guides for buying a flat in Germany.
      </p>
      <div className="mt-8 max-w-[760px]">
        <LearnSearch />
        <ul className="mt-6 border-t" data-testid="learn-links">
          {links.map((link) => (
            <li key={link.to} className="border-b">
              <Link
                to={link.to}
                className="flex items-center gap-4 py-4 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{link.title}</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">
                    {link.description}
                  </span>
                </span>
                <ChevronRight
                  className="size-4 shrink-0 text-ink-3"
                  aria-hidden
                />
              </Link>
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
