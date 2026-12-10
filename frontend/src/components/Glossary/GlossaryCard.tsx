/**
 * Glossary Card Component
 * Displays a glossary term summary as a nav card
 */

import { NavCard } from "@/components/Common/NavCard"
import type { GlossaryCategory, GlossaryTermSummary } from "@/models/glossary"

interface IProps {
  term: GlossaryTermSummary
  showCategory?: boolean
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const CATEGORY_LABELS: Record<GlossaryCategory, string> = {
  buying_process: "Buying process",
  costs_taxes: "Costs and taxes",
  financing: "Financing",
  legal: "Legal",
  rental: "Rental",
  property_types: "Property types",
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Glossary term summary card. */
function GlossaryCard(props: Readonly<IProps>) {
  const { term, showCategory = true, className } = props

  return (
    <NavCard
      title={term.termDe}
      to="/glossary/$slug"
      params={{ slug: term.slug }}
      meta={term.termEn}
      description={term.definitionShort}
      tags={
        showCategory ? [{ label: CATEGORY_LABELS[term.category] }] : undefined
      }
      className={className}
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { CATEGORY_LABELS, GlossaryCard }
