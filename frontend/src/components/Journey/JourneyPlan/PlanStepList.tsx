/**
 * Plan Step List
 * Compact ordered list of every step in the quick plan; selects a step.
 */

import { Check } from "lucide-react"
import { cn } from "@/common/utils"
import type { JourneyStep } from "@/models/journey"

interface IProps {
  steps: JourneyStep[]
  selectedId?: string
  onSelect: (stepId: string) => void
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Numbered step list with completion ticks. */
function PlanStepList(props: Readonly<IProps>) {
  const { steps, selectedId, onSelect } = props

  return (
    <nav aria-label="Your plan">
      <ol className="space-y-1">
        {steps.map((step) => {
          const isSelected = step.id === selectedId
          const isDone = step.status === "completed"
          return (
            <li key={step.id}>
              <button
                type="button"
                data-testid="plan-step-item"
                aria-current={isSelected ? "step" : undefined}
                onClick={() => onSelect(step.id)}
                className={cn(
                  "flex min-h-[44px] w-full items-center gap-3 rounded-md px-2 py-2 text-left text-sm transition-colors hover:bg-muted",
                  isSelected && "bg-muted font-medium",
                )}
              >
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs",
                    isDone &&
                      "border-primary bg-primary text-primary-foreground",
                    isSelected && !isDone && "border-primary text-primary",
                  )}
                >
                  {isDone ? (
                    <Check className="h-3.5 w-3.5" aria-label="Done" />
                  ) : (
                    step.step_number
                  )}
                </span>
                <span
                  className={cn(
                    isDone && !isSelected && "text-muted-foreground",
                  )}
                >
                  {step.title}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PlanStepList }
