/**
 * "Your buying plan": one quiet row below the properties with the plan's
 * progress, the next step and an outline button. Journeys are a pass
 * feature: without paid access the button leads to the pass (#312).
 */

import { Link } from "@tanstack/react-router"

import { cn } from "@/common/utils"
import { Button } from "@/components/ui/button"
import type { JourneyOverview } from "@/models/dashboard"

interface IProps {
  journey: JourneyOverview
  locked: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** Thin segments, one per step, filled up to the current step. */
function PlanSegments(props: Readonly<{ filled: number; total: number }>) {
  const { filled, total } = props

  return (
    <div
      role="progressbar"
      aria-label="Buying plan progress"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={filled}
      aria-valuetext={`Step ${filled} of ${total}`}
      className="flex w-full gap-1 md:w-auto"
    >
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={cn(
            "h-1 flex-1 rounded-sm md:w-5 md:flex-none",
            i < filled ? "bg-foreground" : "bg-border",
          )}
        />
      ))}
    </div>
  )
}

/** Default component. Buying plan row with "Open next step". */
function BuyingPlanRow(props: Readonly<IProps>) {
  const { journey, locked } = props
  const total = Math.max(journey.totalSteps, 1)
  const done = !journey.nextStepTitle
  const step = done ? total : Math.min(journey.currentStepNumber, total)

  return (
    <section aria-labelledby="buying-plan-label" data-testid="buying-plan">
      <h2
        id="buying-plan-label"
        className="mt-10 mb-3 text-[13px] font-normal text-ink-3 md:mt-14"
      >
        Your buying plan
      </h2>
      <div className="flex flex-wrap items-center gap-3 border-y py-5 md:flex-nowrap md:gap-6">
        <PlanSegments filled={step} total={total} />
        <div className="min-w-0 flex-1 basis-full md:basis-auto">
          <p className="font-medium">
            {done ? "All steps done" : `Next: ${journey.nextStepTitle}`}
          </p>
          <p className="text-[13px] text-ink-3">
            Step {step} of {total} · {journey.title}
          </p>
        </div>
        <Button variant="outline" className="h-10 w-full md:w-auto" asChild>
          {locked ? (
            <Link to="/settings" search={{ tab: "plan" }}>
              Get the pass
            </Link>
          ) : (
            <Link
              to="/journeys/$journeyId"
              params={{ journeyId: journey.id }}
              search={{ phase: undefined }}
            >
              {done ? "Open the plan" : "Open next step"}
            </Link>
          )}
        </Button>
      </div>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { BuyingPlanRow }
