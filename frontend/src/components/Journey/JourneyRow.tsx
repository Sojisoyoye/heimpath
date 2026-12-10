/**
 * Journey Row
 * One plan in the plans list: title and facts, "Step 1 of 7" over a thin
 * bar, the next step, and a quiet "…" menu. The whole row opens the plan.
 */

import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import type { JourneyPublic } from "@/models/journey"
import { PlanMenu } from "./JourneyPlan/PlanMenu"
import { PlanSegments } from "./JourneyPlan/PlanSegments"
import { planMetaLine, planPosition } from "./JourneyPlan/planSummary"

interface IProps {
  journey: JourneyPublic
  onDelete?: (id: string) => void
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. A hairline row linking to the plan. */
function JourneyRow(props: Readonly<IProps>) {
  const { journey, onDelete } = props
  const { t } = useTranslation("plan")
  const position = planPosition(journey)

  return (
    <li
      className="relative flex flex-col gap-3 border-b py-4 transition-colors hover:bg-muted md:flex-row md:items-center md:gap-6 md:py-5"
      data-testid="journey-card"
    >
      <div className="min-w-0 flex-1 pr-12 md:pr-0">
        <Link
          to="/journeys/$journeyId"
          params={{ journeyId: journey.id }}
          search={{ phase: undefined }}
          className="font-medium after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
        >
          {journey.title}
        </Link>
        <p className="mt-0.5 text-[13px] text-ink-3">{planMetaLine(journey)}</p>
      </div>

      <div className="space-y-2 md:w-40 md:shrink-0">
        <p className="tabular-nums text-sm">
          {t("progress.stepOf", {
            current: position.stepNumber,
            total: position.total,
          })}
        </p>
        <PlanSegments completed={position.completed} total={position.total} />
      </div>

      <p className="text-sm text-muted-foreground md:w-64 md:shrink-0">
        {position.isComplete
          ? t("row.allDone")
          : t("row.next", { title: position.nextStep?.title ?? "" })}
      </p>

      {onDelete && (
        <div className="absolute top-2 right-0 z-10 md:relative md:top-auto md:right-auto">
          <PlanMenu
            label={t("row.options", { title: journey.title })}
            onDelete={() => onDelete(journey.id)}
          />
        </div>
      )}
    </li>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { JourneyRow }
