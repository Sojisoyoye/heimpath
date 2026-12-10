/**
 * Journey Plan
 * The buying plan (v3): one reading column with the plan's facts in one
 * line, "Step 2 of 7" over a thin progress bar, and the steps as quiet rows
 * with the selected step open (docs/product/in-app-ux-redesign.md §4.6).
 */

import { useState } from "react"
import { useTranslation } from "react-i18next"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import type { JourneyPublic } from "@/models/journey"
import { JourneyProvider } from "../JourneyContext"
import { PlanHeader } from "./PlanHeader"
import { PlanSegments } from "./PlanSegments"
import { PlanStepList } from "./PlanStepList"
import { planPosition } from "./planSummary"

interface IProps {
  journey: JourneyPublic
  onTaskToggle: (stepId: string, taskId: string, isCompleted: boolean) => void
  onDelete?: () => void
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. The buying plan, one step open at a time. */
function JourneyPlan(props: Readonly<IProps>) {
  const { journey, onTaskToggle, onDelete } = props
  const { t } = useTranslation("plan")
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
        <PlanHeader journey={journey} onDelete={onDelete} />

        <div className="mt-8 space-y-2.5" data-testid="plan-progress">
          <p className="text-sm font-medium" aria-live="polite">
            {t("progress.stepOf", {
              current: selectedIndex + 1,
              total: steps.length,
            })}
          </p>
          <PlanSegments completed={position.completed} total={steps.length} />
        </div>

        {position.isComplete && (
          <p className="mt-6 text-[15px]" data-testid="plan-complete">
            {t("plan.complete")}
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
