/**
 * One quiet line below the properties pointing to the next step of the
 * buying plan. The plan itself lives on the Buying plan tab, so this only
 * shows while there is a next step. Journeys are a pass feature: without
 * paid access the line leads to the pass (#312).
 */

import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import type { JourneyOverview } from "@/models/dashboard"

interface IProps {
  journey: JourneyOverview
  locked: boolean
}

/******************************************************************************
                              Constants
******************************************************************************/

const LINK =
  "inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-4 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-ring"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. "Next in your plan: …" while the plan is open. */
function BuyingPlanRow(props: Readonly<IProps>) {
  const { journey, locked } = props
  const { t } = useTranslation("dashboard")
  if (!journey.nextStepTitle) return null

  return (
    <p
      data-testid="buying-plan"
      className="mt-10 text-[15px] text-muted-foreground md:mt-14"
    >
      {t("buyingPlan.next")}{" "}
      {locked ? (
        <>
          {journey.nextStepTitle}.{" "}
          <Link to="/settings" search={{ tab: "plan" }} className={LINK}>
            {t("buyingPlan.getPass")}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </>
      ) : (
        <Link
          to="/journeys/$journeyId"
          params={{ journeyId: journey.id }}
          search={{ phase: undefined }}
          className={LINK}
        >
          {journey.nextStepTitle}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </p>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { BuyingPlanRow }
