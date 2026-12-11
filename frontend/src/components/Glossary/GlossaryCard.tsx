/**
 * Glossary Card Component
 * Displays a glossary term summary as a nav card
 */

import { useTranslation } from "react-i18next"

import { NavCard } from "@/components/Common/NavCard"
import type { GlossaryTermSummary } from "@/models/glossary"

interface IProps {
  term: GlossaryTermSummary
  showCategory?: boolean
  /** `row` for the browse and search lists, `card` for related terms. */
  layout?: "card" | "row"
  className?: string
}

/******************************************************************************
                              Functions
******************************************************************************/

/**
 * The term's English equivalent, shown on English pages only: German pages
 * use the German term on its own, without an English gloss.
 */
function englishEquivalent(
  termEn: string,
  language: string,
): string | undefined {
  return language === "en" ? termEn : undefined
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Glossary term summary card. */
function GlossaryCard(props: Readonly<IProps>) {
  const { term, showCategory = true, layout = "card", className } = props
  const { t, i18n } = useTranslation("learn")

  return (
    <NavCard
      layout={layout}
      title={term.termDe}
      to="/glossary/$slug"
      params={{ slug: term.slug }}
      meta={englishEquivalent(term.termEn, i18n.language)}
      description={term.definitionShort}
      tags={
        showCategory
          ? [{ label: t(`glossary.categories.${term.category}`) }]
          : undefined
      }
      className={className}
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { englishEquivalent, GlossaryCard }
