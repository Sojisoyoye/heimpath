/**
 * Plan Step Card
 * One quick-plan step: why it matters, up to three tasks, one primary CTA,
 * collapsed "Learn more" guide and Back / Next step navigation.
 */

import { Link } from "@tanstack/react-router"
import { ArrowLeft, ArrowRight, ChevronDown } from "lucide-react"
import { type ReactNode, useId, useState } from "react"
import { isPathEnabled } from "@/common/constants/features"
import { cn } from "@/common/utils"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card"
import type { JourneyPublic, JourneyStep } from "@/models/journey"
import { TaskCheckbox } from "../TaskCheckbox"
import { formatReadingTime, stepReadingSeconds } from "./readingTime"
import { STEP_GUIDES } from "./stepGuides"

interface IProps {
  journey: JourneyPublic
  step: JourneyStep
  onTaskToggle: (stepId: string, taskId: string, isCompleted: boolean) => void
  onBack?: () => void
  onNext?: () => void
}

/******************************************************************************
                              Components
******************************************************************************/

/** Collapsed-by-default detailed guide. */
function LearnMore(props: Readonly<{ children: ReactNode }>) {
  const { children } = props
  const [isOpen, setIsOpen] = useState(false)
  const regionId = useId()

  return (
    <div className="border-t pt-3">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={regionId}
        onClick={() => setIsOpen((v) => !v)}
        className="flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-primary hover:underline"
      >
        <ChevronDown
          className={cn(
            "h-4 w-4 transition-transform motion-reduce:transition-none",
            isOpen && "rotate-180",
          )}
          aria-hidden="true"
        />
        Learn more
      </button>
      {isOpen && (
        <div
          id={regionId}
          data-testid="plan-learn-more"
          className="mt-3 space-y-4"
        >
          {children}
        </div>
      )}
    </div>
  )
}

/** Default component. Focused card for the selected step. */
function PlanStepCard(props: Readonly<IProps>) {
  const { journey, step, onTaskToggle, onBack, onNext } = props

  const guide = step.content_key ? STEP_GUIDES[step.content_key] : undefined
  const cta = guide?.cta?.(journey)
  const showCta = !!cta && isPathEnabled(cta.to)
  const readingSeconds = stepReadingSeconds(step, cta?.label)

  return (
    <Card data-testid="plan-step-card" className="gap-4">
      <CardHeader className="space-y-1.5">
        <p className="text-xs font-medium text-muted-foreground">
          {formatReadingTime(readingSeconds)}
        </p>
        <h2 className="text-xl font-semibold leading-tight">{step.title}</h2>
        {step.description && (
          <p className="text-sm text-muted-foreground">{step.description}</p>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="space-y-2">
          {step.tasks.map((task) => (
            <TaskCheckbox
              key={task.id}
              task={task}
              showOptionalLabel
              onToggle={(taskId, isCompleted) =>
                onTaskToggle(step.id, taskId, isCompleted)
              }
            />
          ))}
        </div>

        {showCta && cta && (
          <Button asChild size="lg" className="w-full sm:w-auto">
            <Link to={cta.to} search={cta.search}>
              {cta.label}
              <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        )}

        {guide && <LearnMore>{guide.learnMore({ journey, step })}</LearnMore>}
      </CardContent>

      <CardFooter className="justify-between gap-3 border-t pt-4">
        <Button variant="ghost" onClick={onBack} disabled={!onBack}>
          <ArrowLeft className="mr-1 h-4 w-4" />
          Back
        </Button>
        {onNext && (
          <Button variant={showCta ? "outline" : "default"} onClick={onNext}>
            Next step
            <ArrowRight className="ml-1 h-4 w-4" />
          </Button>
        )}
      </CardFooter>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PlanStepCard }
