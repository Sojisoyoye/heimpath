/**
 * Wizard Step Indicator Component
 * Shows progress through wizard steps
 */

import { Check } from "lucide-react"

import { cn } from "@/common/utils"

interface WizardStep {
  id: number
  title: string
}

interface IProps {
  steps: WizardStep[]
  currentStep: number
  /** Step IDs that have a confirmed selection — shown with amber checkmark. */
  completedSteps?: Set<number>
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Single step indicator. */
function StepDot(props: {
  step: WizardStep
  position: number
  isCurrent: boolean
  isCompleted: boolean
  isLast: boolean
}) {
  const { step, position, isCurrent, isCompleted, isLast } = props

  return (
    <div className="flex items-center">
      <div className="flex flex-col items-center">
        <div
          className={cn(
            "flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full border-2 text-xs sm:text-sm font-medium transition-all",
            isCompleted
              ? "border-amber-600 bg-amber-600 text-white"
              : isCurrent
                ? "border-blue-600 bg-blue-600 text-white"
                : "border-muted-foreground/30 bg-background text-muted-foreground",
          )}
        >
          {isCompleted ? <Check className="h-4 w-4 sm:h-5 sm:w-5" /> : position}
        </div>
        <span
          className={cn(
            "mt-2 text-xs font-medium text-center max-w-[80px] hidden sm:block",
            isCompleted
              ? "text-amber-600"
              : isCurrent
                ? "text-foreground"
                : "text-muted-foreground",
          )}
        >
          {step.title}
        </span>
      </div>

      {!isLast && (
        <div
          className={cn(
            "mx-1 sm:mx-2 h-0.5 w-4 shrink sm:min-w-4 sm:flex-1 sm:max-w-16",
            isCompleted ? "bg-amber-600" : "bg-muted-foreground/30",
          )}
        />
      )}
    </div>
  )
}

/** Default component. Wizard step indicator showing progress through steps. */
function WizardStepIndicator(props: IProps) {
  const { steps, currentStep, completedSteps, className } = props

  // Step ids may not start at 1 (e.g. when the journey-type step is skipped),
  // so display positions rather than ids.
  const currentIndex = steps.findIndex((s) => s.id === currentStep)
  const isSummary = currentIndex === -1
  const mobileLabel = isSummary
    ? "Review"
    : `Step ${currentIndex + 1} of ${steps.length}`

  return (
    <div className={cn("space-y-1", className)}>
      {/* Mobile: compact text label avoids connector-margin overflow on narrow viewports */}
      <p className="text-center text-sm text-muted-foreground sm:hidden">
        {mobileLabel}
      </p>

      {/* sm+: full dot-and-connector row */}
      <div className="hidden sm:flex sm:items-start sm:justify-center">
        {steps.map((step, index) => (
          <StepDot
            key={step.id}
            step={step}
            position={index + 1}
            isCurrent={step.id === currentStep}
            isCompleted={
              completedSteps
                ? completedSteps.has(step.id)
                : step.id < currentStep
            }
            isLast={index === steps.length - 1}
          />
        ))}
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { WizardStepIndicator }
