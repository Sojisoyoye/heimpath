/**
 * Journey Plan
 * Quick-plan (v3) journey view: one step at a time with "Step 2 of 7"
 * progress, a compact step list and no phase tabs.
 */

import { Link } from "@tanstack/react-router"
import { ArrowLeft, PartyPopper, Trash2 } from "lucide-react"
import { useState } from "react"
import { GERMAN_STATES } from "@/common/constants"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import type { JourneyPublic } from "@/models/journey"
import { JourneyProvider } from "../JourneyContext"
import { ProgressBar } from "../ProgressBar"
import { PlanStepCard } from "./PlanStepCard"
import { PlanStepList } from "./PlanStepList"
import { formatDuration, stepReadingSeconds } from "./readingTime"
import { STEP_GUIDES } from "./stepGuides"

interface IProps {
  journey: JourneyPublic
  onTaskToggle: (stepId: string, taskId: string, isCompleted: boolean) => void
  onDelete?: () => void
}

/******************************************************************************
                              Functions
******************************************************************************/

/** e.g. "Flat in Leipzig, Sachsen · to live in". */
function describeJourney(journey: JourneyPublic): string {
  const noun =
    !journey.property_type || journey.property_type === "apartment"
      ? "Flat"
      : "Property"
  const stateName = GERMAN_STATES.find(
    (s) => s.code === journey.property_location,
  )?.name
  const place = [journey.property_goals?.preferred_area, stateName]
    .filter(Boolean)
    .join(", ")
  const use =
    journey.property_use === "rent_out"
      ? "to rent out"
      : journey.property_use === "live_in"
        ? "to live in"
        : undefined
  return [`${noun}${place ? ` in ${place}` : ""}`, use]
    .filter(Boolean)
    .join(" · ")
}

/** Total reading time for every step, as shown by default. */
function totalReadingSeconds(journey: JourneyPublic): number {
  return journey.steps.reduce((sum, step) => {
    const guide = step.content_key ? STEP_GUIDES[step.content_key] : undefined
    return sum + stepReadingSeconds(step, guide?.cta?.(journey).label)
  }, 0)
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Focused seven-step plan. */
function JourneyPlan(props: Readonly<IProps>) {
  const { journey, onTaskToggle, onDelete } = props
  const { steps } = journey

  const [selectedId, setSelectedId] = useState<string | undefined>(
    () =>
      (
        steps.find((s) => s.step_number === journey.current_step_number) ??
        steps[0]
      )?.id,
  )

  const selectedIndex = Math.max(
    0,
    steps.findIndex((s) => s.id === selectedId),
  )
  const selectedStep = steps[selectedIndex]
  const completedCount = steps.filter((s) => s.status === "completed").length
  const isComplete = steps.length > 0 && completedCount === steps.length
  const progressPercent =
    steps.length > 0 ? (completedCount / steps.length) * 100 : 0

  // Only move focus after the user navigates, not on first render
  const [hasNavigated, setHasNavigated] = useState(false)
  const selectStep = (stepId: string) => {
    setHasNavigated(true)
    setSelectedId(stepId)
  }
  const goTo = (index: number) => {
    const target = steps[index]
    if (target) selectStep(target.id)
  }

  return (
    <JourneyProvider journey={journey}>
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-start gap-2">
          <Button variant="ghost" size="icon" className="shrink-0" asChild>
            <Link to="/journeys" aria-label="Back to my journeys">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold sm:text-2xl">{journey.title}</h1>
            <p className="text-sm text-muted-foreground">
              {describeJourney(journey)} · {steps.length} steps, about{" "}
              {formatDuration(totalReadingSeconds(journey))} to read
            </p>
          </div>
          {onDelete && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Delete journey"
              className="shrink-0 text-muted-foreground hover:text-destructive"
              onClick={onDelete}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>

        <div className="space-y-2" data-testid="plan-progress">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium" aria-live="polite">
              Step {selectedIndex + 1} of {steps.length}
            </span>
            <span className="text-muted-foreground">
              {completedCount} of {steps.length} done
            </span>
          </div>
          <ProgressBar value={progressPercent} size="sm" />
        </div>

        {isComplete && (
          <Card>
            <CardContent className="flex items-center gap-3 py-4">
              <PartyPopper className="h-5 w-5 shrink-0 text-primary" />
              <p className="text-sm font-medium">
                You have finished every step. Congratulations on your purchase.
              </p>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
          {/* Card first on mobile so the current step is above the fold */}
          <div className="order-last lg:order-first">
            <PlanStepList
              steps={steps}
              selectedId={selectedStep?.id}
              onSelect={selectStep}
            />
          </div>
          {selectedStep && (
            <PlanStepCard
              key={selectedStep.id}
              journey={journey}
              step={selectedStep}
              focusOnMount={hasNavigated}
              onTaskToggle={onTaskToggle}
              onBack={
                selectedIndex > 0 ? () => goTo(selectedIndex - 1) : undefined
              }
              onNext={
                selectedIndex < steps.length - 1
                  ? () => goTo(selectedIndex + 1)
                  : undefined
              }
            />
          )}
        </div>

        <LegalDisclaimer variant="combined" layout="compact" />
      </div>
    </JourneyProvider>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { JourneyPlan }
