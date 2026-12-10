/**
 * Journey Plan
 * The buying plan (v3): one reading column with the plan's facts in one
 * line, "Step 2 of 7" over a thin progress bar, and the steps as quiet rows
 * with the selected step open (docs/product/in-app-ux-redesign.md §4.6).
 */

import { Link } from "@tanstack/react-router"
import { ArrowLeft } from "lucide-react"
import { useState } from "react"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import type { JourneyPublic } from "@/models/journey"
import { JourneyProvider } from "../JourneyContext"
import { PlanMenu } from "./PlanMenu"
import { PlanSegments } from "./PlanSegments"
import { PlanStepList } from "./PlanStepList"
import { planMetaLine, planPosition } from "./planSummary"

interface IProps {
  journey: JourneyPublic
  onTaskToggle: (stepId: string, taskId: string, isCompleted: boolean) => void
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

/** Default component. The buying plan, one step open at a time. */
function JourneyPlan(props: Readonly<IProps>) {
  const { journey, onTaskToggle, onDelete } = props
  const { steps } = journey
  const position = planPosition(journey)

  const [selectedId, setSelectedId] = useState<string | undefined>(
    () => (position.nextStep ?? steps[steps.length - 1])?.id,
  )
  const selectedIndex = Math.max(
    0,
    steps.findIndex((s) => s.id === selectedId),
  )

  // Only move focus after the user navigates, not on first render
  const [hasNavigated, setHasNavigated] = useState(false)
  const selectStep = (stepId: string) => {
    setHasNavigated(true)
    setSelectedId(stepId)
  }

  return (
    <JourneyProvider journey={journey}>
      <div className="mx-auto max-w-[760px]">
        <Link
          to="/journeys"
          className="-ml-1 inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-1 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Buying plans
        </Link>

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

        <div className="mt-8 space-y-2.5" data-testid="plan-progress">
          <p className="text-sm font-medium" aria-live="polite">
            Step {selectedIndex + 1} of {steps.length}
          </p>
          <PlanSegments completed={position.completed} total={steps.length} />
        </div>

        {position.isComplete && (
          <p className="mt-6 text-[15px]" data-testid="plan-complete">
            You have finished every step. Congratulations on your purchase.
          </p>
        )}

        <PlanStepList
          className="mt-8"
          journey={journey}
          selectedId={steps[selectedIndex]?.id}
          focusOnSelect={hasNavigated}
          onSelect={selectStep}
          onTaskToggle={onTaskToggle}
        />

        <LegalDisclaimer
          variant="combined"
          layout="compact"
          className="mt-10"
        />
      </div>
    </JourneyProvider>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { JourneyPlan }
