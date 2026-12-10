/**
 * Journey List
 * The user's plans as hairline rows, stacked on mobile.
 */

import { useTranslation } from "react-i18next"
import { cn } from "@/common/utils"
import { Skeleton } from "@/components/ui/skeleton"
import type { JourneyPublic } from "@/models/journey"
import { JourneyRow } from "./JourneyRow"

interface IProps {
  journeys: JourneyPublic[]
  isLoading?: boolean
  onDelete?: (id: string) => void
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Skeleton rows in the shape of the list. */
function JourneyRowsSkeleton() {
  return (
    <div aria-hidden="true" className="border-t">
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex items-center gap-6 border-b py-5">
          <Skeleton className="h-10 flex-1" />
          <Skeleton className="hidden h-5 w-40 md:block" />
          <Skeleton className="hidden h-5 w-64 md:block" />
        </div>
      ))}
    </div>
  )
}

/** Default component. List of plans, or an empty-state line. */
function JourneyList(props: Readonly<IProps>) {
  const { journeys, isLoading = false, onDelete, className } = props
  const { t } = useTranslation("plan")

  if (isLoading) {
    return <JourneyRowsSkeleton />
  }

  if (journeys.length === 0) {
    return (
      <p
        className={cn("border-t pt-5 text-muted-foreground", className)}
        data-testid="journeys-empty"
      >
        {t("list.empty")}
      </p>
    )
  }

  return (
    <ul
      aria-label={t("list.title")}
      className={cn("border-t", className)}
      data-testid="journeys-list"
    >
      {journeys.map((journey) => (
        <JourneyRow key={journey.id} journey={journey} onDelete={onDelete} />
      ))}
    </ul>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { JourneyList }
