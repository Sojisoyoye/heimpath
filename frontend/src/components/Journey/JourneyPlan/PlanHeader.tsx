/**
 * Plan Header
 * The "Your plans" back link, and the plan's title with its facts line and
 * "…" menu, shared by the plan page, the read-only plan and the new-plan page.
 */

import { Link } from "@tanstack/react-router"
import { ArrowLeft } from "lucide-react"
import { useTranslation } from "react-i18next"
import type { JourneyPublic } from "@/models/journey"
import { PlanMenu } from "./PlanMenu"
import { planMetaLine } from "./planSummary"

interface IProps {
  journey: JourneyPublic
  onDelete?: () => void
}

/******************************************************************************
                              Constants
******************************************************************************/

const H1 =
  "text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] md:text-[32px]"

/******************************************************************************
                              Components
******************************************************************************/

/** Quiet "← Your plans" link back to the plans list. */
function BackToPlansLink() {
  const { t } = useTranslation("plan")

  return (
    <Link
      to="/journeys"
      className="-ml-1 inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-1 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      {t("list.title")}
    </Link>
  )
}

/** Default component. Back link, plan title, facts line and menu. */
function PlanHeader(props: Readonly<IProps>) {
  const { journey, onDelete } = props

  return (
    <>
      <BackToPlansLink />
      <div className="mt-2 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className={H1}>{journey.title}</h1>
          <p
            className="mt-1.5 text-sm text-muted-foreground"
            data-testid="plan-meta"
          >
            {planMetaLine(journey)}
          </p>
        </div>
        {onDelete && <PlanMenu onDelete={onDelete} />}
      </div>
    </>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { BackToPlansLink, PlanHeader }
