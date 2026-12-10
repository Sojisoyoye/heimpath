/**
 * Law Card Component
 * Displays a law summary as a nav card: title, citation, one-line summary
 * and outline tags, with the bookmark toggle in place of the chevron.
 */

import { useTranslation } from "react-i18next"

import { NavCard } from "@/components/Common/NavCard"
import type { LawSummary } from "@/models/legal"
import { BookmarkButton } from "./BookmarkButton"

interface IProps {
  law: LawSummary
  showCategory?: boolean
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Law summary card. */
function LawCard(props: Readonly<IProps>) {
  const { law, showCategory = true, className } = props
  const { t } = useTranslation("learn")

  const categoryLabel = t(`laws.categories.${law.category}`, {
    defaultValue: law.category,
  })
  const propertyType = law.propertyType ?? "all"
  const tags = [
    ...(showCategory ? [{ label: categoryLabel }] : []),
    { label: t(`laws.propertyTypes.${propertyType}`) },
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
