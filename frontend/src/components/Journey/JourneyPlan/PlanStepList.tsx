/**
 * Plan Step List
 * Every step of the plan as a quiet row; the selected step is open in place.
 */

import { Check } from "lucide-react"
import { useTranslation } from "react-i18next"
import { cn } from "@/common/utils"
import type { JourneyPublic, JourneyStep } from "@/models/journey"
import { PlanStepCard } from "./PlanStepCard"
import { planPosition } from "./planSummary"

interface IProps {
  journey: JourneyPublic
  selectedId?: string
  onSelect: (stepId: string) => void
  onTaskToggle: (stepId: string, taskId: string, isCompleted: boolean) => void
  /** Focus the opened step's title (after the user picked a step). */
  focusOnSelect?: boolean
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Step number in a circle: filled ink when open, a tick when done. */
function StepMarker(
  props: Readonly<{ step: JourneyStep; isSelected: boolean }>,
) {
  const { step, isSelected } = props
  const { t } = useTranslation("plan")
  const isDone = step.status === "completed"

  return (
    <span
      className={cn(
        "tabular-nums flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium",
        isSelected
          ? "border-foreground bg-foreground text-background"
          : "border-border text-muted-foreground",
      )}
    >
      {isDone ? (
        <Check className="h-3.5 w-3.5" aria-label={t("plan.done")} />
      ) : (
        step.step_number
      )}
    </span>
  )
}

/** Default component. Ordered step rows with the selected step open. */
function PlanStepList(props: Readonly<IProps>) {
  const {
    journey,
    selectedId,
    onSelect,
    onTaskToggle,
    focusOnSelect,
    className,
  } = props
  const { t } = useTranslation("plan")
  const { steps } = journey
  const lastIndex = steps.length - 1
  const isPlanComplete = planPosition(journey).isComplete

  return (
    <ol aria-label={t("plan.ariaLabel")} className={cn("border-t", className)}>
      {steps.map((step, index) => {
        const isSelected = step.id === selectedId
        const isDone = step.status === "completed"
        const marker = <StepMarker step={step} isSelected={isSelected} />

        if (isSelected) {
          return (
            <li key={step.id} className="border-b">
              <PlanStepCard
                journey={journey}
                step={step}
                marker={marker}
                focusOnMount={focusOnSelect}
                onTaskToggle={onTaskToggle}
                onBack={
                  index > 0 ? () => onSelect(steps[index - 1].id) : undefined
                }
                onNext={
                  index < lastIndex
                    ? () => onSelect(steps[index + 1].id)
                    : undefined
                }
                showFinish={isPlanComplete && index === lastIndex}
              />
            </li>
          )
        }

        return (
          <li key={step.id} className="border-b">
            <button
              type="button"
              data-testid="plan-step-item"
              onClick={() => onSelect(step.id)}
              className="flex min-h-[52px] w-full items-center gap-3 px-1 py-3 text-left text-[15px] transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            >
              {marker}
              <span className={cn("flex-1", isDone && "text-muted-foreground")}>
                {step.title}
              </span>
              {isDone && (
                <span className="text-[13px] text-ink-3" aria-hidden="true">
                  {t("plan.done")}
                </span>
              )}
            </button>
          </li>
        )
      })}
    </ol>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PlanStepList }
