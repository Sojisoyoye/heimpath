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
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Glossary term summary card. */
function GlossaryCard(props: Readonly<IProps>) {
  const { term, showCategory = true, className } = props
  const { t } = useTranslation("learn")

  return (
    <NavCard
      title={term.termDe}
      to="/glossary/$slug"
      params={{ slug: term.slug }}
      meta={term.termEn}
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

export { GlossaryCard }
