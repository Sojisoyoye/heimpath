import { Link } from "@tanstack/react-router"
import { ArrowRight, BookOpen, Languages, Scale } from "lucide-react"
import { useTranslation } from "react-i18next"

import {
  ARTICLES_LABEL,
  GLOSSARY_LABEL,
  LAWS_LABEL,
} from "@/common/constants/marketing"

import { AnimateIn } from "./AnimateIn"

/******************************************************************************
                              Constants
******************************************************************************/

const FREE_LIBRARY = [
  {
    icon: BookOpen,
    title: "Guides",
    description: `${ARTICLES_LABEL} covering the buying process, costs and taxes, and common pitfalls for foreign buyers.`,
    href: "/articles",
    cta: "Read the guides",
  },
  {
    icon: Scale,
    title: "Laws explained",
    description: `${LAWS_LABEL} and regulations explained in plain English.`,
    href: "/laws",
    cta: "Browse the laws",
  },
  {
    icon: Languages,
    title: "Glossary",
    description: `${GLOSSARY_LABEL} translated and explained — no dictionary needed.`,
    href: "/glossary",
    cta: "Explore the glossary",
  },
] as const

/******************************************************************************
                              Components
******************************************************************************/

/** Free content library teaser for the landing page — headline on the left,
 * a plain list of the three libraries on the right. The guides, laws and
 * glossary are written in English for foreign buyers, so the German page
 * leaves the section out (its copy stays English only). */
function FreeLibrarySection() {
  const { i18n } = useTranslation()
  if (i18n.language === "de") return null

  return (
    <section className="border-t py-20 md:py-28" id="free-library">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-20">
          <AnimateIn>
            <p className="mb-3 text-sm font-medium text-ink-3">
              Free to read, no sign-up required
            </p>
            <h2 className="text-3xl font-semibold tracking-tight text-balance text-foreground md:text-4xl">
              {LAWS_LABEL}, in-depth guides and a full glossary of property
              terms.
            </h2>
            <p className="mt-6 max-w-md text-sm text-muted-foreground">
              Want to save your favourites?{" "}
              <Link
                to="/signup"
                className="rounded-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                Create an account
              </Link>{" "}
              to bookmark laws, track articles you've read and personalise your
              feed.
            </p>
          </AnimateIn>

          <ul className="border-b">
            {FREE_LIBRARY.map((item, i) => (
              <li key={item.href} className="border-t">
                <AnimateIn delayMs={i * 75}>
                  <div className="flex items-start gap-4 py-6">
                    <item.icon
                      aria-hidden="true"
                      className="mt-0.5 h-6 w-6 shrink-0 text-primary"
                    />
                    <div className="flex-1">
                      <h3 className="font-semibold text-foreground">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {item.description}
                      </p>
                      <Link
                        to={item.href}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      >
                        {item.cta}
                        <ArrowRight
                          aria-hidden="true"
                          className="h-3.5 w-3.5"
                        />
                      </Link>
                    </div>
                  </div>
                </AnimateIn>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { FreeLibrarySection }
