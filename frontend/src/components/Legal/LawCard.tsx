/**
 * Law Card Component
 * Displays a law summary as a nav card: title, citation, one-line summary
 * and outline tags, with the bookmark toggle in place of the chevron.
 */

import { LAW_CATEGORIES } from "@/common/constants"
import { NavCard } from "@/components/Common/NavCard"
import type { LawSummary, PropertyTypeApplicability } from "@/models/legal"
import { BookmarkButton } from "./BookmarkButton"

interface IProps {
  law: LawSummary
  showCategory?: boolean
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const PROPERTY_TYPE_LABELS: Record<PropertyTypeApplicability, string> = {
  all: "All properties",
  apartment: "Apartments",
  house: "Houses",
  commercial: "Commercial",
  land: "Land",
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Law summary card. */
function LawCard(props: Readonly<IProps>) {
  const { law, showCategory = true, className } = props

  const categoryLabel =
    LAW_CATEGORIES.find((c) => c.key === law.category)?.label || law.category
  const propertyType = law.propertyType ?? "all"
  const tags = [
    ...(showCategory ? [{ label: categoryLabel }] : []),
    { label: PROPERTY_TYPE_LABELS[propertyType] },
  ]

  return (
    <NavCard
      title={law.titleEn}
      to="/laws/$lawId"
      params={{ lawId: law.id }}
      meta={law.citation}
      description={law.oneLineSummary}
      tags={tags}
      trailing={
        <BookmarkButton
          lawId={law.id}
          isBookmarked={law.isBookmarked ?? false}
          className="-mr-2 -mt-2 size-8"
        />
      }
      className={className}
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { LawCard }
