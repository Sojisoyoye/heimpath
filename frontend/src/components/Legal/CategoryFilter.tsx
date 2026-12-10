/**
 * Category Filter Component
 * Filter laws by category
 */

import { LAW_CATEGORIES } from "@/common/constants"
import { cn } from "@/common/utils"
import { FilterPill } from "@/components/Common/FilterPill"
import type { LawCategoryType } from "@/models/legal"

interface IProps {
  selectedCategory?: LawCategoryType
  onCategoryChange: (category: LawCategoryType | undefined) => void
  categoryCounts?: Record<string, number>
  variant?: "horizontal" | "vertical"
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Category filter pills. */
function CategoryFilter(props: Readonly<IProps>) {
  const {
    selectedCategory,
    onCategoryChange,
    categoryCounts,
    variant = "horizontal",
    className,
  } = props

  const handleCategoryClick = (categoryKey: LawCategoryType) => {
    onCategoryChange(selectedCategory === categoryKey ? undefined : categoryKey)
  }

  return (
    <div
      className={cn(
        "flex gap-2",
        variant === "vertical" ? "flex-col items-start" : "flex-wrap",
        className,
      )}
    >
      {variant === "horizontal" && (
        <FilterPill
          selected={!selectedCategory}
          onClick={() => onCategoryChange(undefined)}
        >
          All
        </FilterPill>
      )}

      {LAW_CATEGORIES.map((category) => (
        <FilterPill
          key={category.key}
          selected={selectedCategory === category.key}
          count={categoryCounts?.[category.key]}
          onClick={() => handleCategoryClick(category.key)}
        >
          {category.label}
        </FilterPill>
      ))}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { CategoryFilter }
