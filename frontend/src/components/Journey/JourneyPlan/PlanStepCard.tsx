/**
 * Plan Step Card
 * The open step in the plan: why it matters, up to three tasks, one primary
 * CTA, a collapsed "Learn more" guide and quiet Back / Next step buttons.
 * On the last step of a finished plan, "Done" takes Next's place.
 */

import { Link } from "@tanstack/react-router"
import { ArrowLeft, ArrowRight, ChevronDown } from "lucide-react"
import { type ReactNode, useEffect, useId, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { isPathEnabled } from "@/common/constants/features"
import { cn } from "@/common/utils"
import { Button } from "@/components/ui/button"
import type { JourneyPublic, JourneyStep } from "@/models/journey"
import { GuideActionsContext } from "../StepContent/GuideActionsContext"
import { TaskCheckbox } from "../TaskCheckbox"
import { formatReadingTime, stepReadingSeconds } from "./readingTime"
import { STEP_GUIDES } from "./stepGuides"

interface IProps {
  journey: JourneyPublic
  step: JourneyStep
  onTaskToggle: (stepId: string, taskId: string, isCompleted: boolean) => void
  onBack?: () => void
  onNext?: () => void
  /** Focus and scroll to the step title on mount (after Back / Next / select). */
  focusOnMount?: boolean
  /** The step's number marker, shown beside the title. */
  marker?: ReactNode
  /** The plan is finished and this is its last step: offer a way out. */
  showFinish?: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** Collapsed-by-default detailed guide. */
function LearnMore(props: Readonly<{ children: ReactNode }>) {
  const { children } = props
  const { t } = useTranslation("plan")
  const [isOpen, setIsOpen] = useState(false)
  const regionId = useId()

  return (
    <div>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={regionId}
        onClick={() => setIsOpen((v) => !v)}
        className="-ml-1 flex min-h-[44px] items-center gap-1.5 rounded-md px-1 text-sm font-medium text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring"
      >
        <ChevronDown
          className={cn(
            "h-4 w-4 transition-transform motion-reduce:transition-none",
            isOpen && "rotate-180",
          )}
          aria-hidden="true"
        />
        {t("plan.learnMore")}
      </button>
      <div
        id={regionId}
        data-testid="plan-learn-more"
        hidden={!isOpen}
        className="mt-2 space-y-6"
      >
        {/* Learn more is reading only: the card's single CTA stays the action */}
        {isOpen && (
          <GuideActionsContext.Provider value={false}>
            {children}
          </GuideActionsContext.Provider>
        )}
      </div>
    </div>
  )
}

/** Default component. Focused card for the selected step. */
function PlanStepCard(props: Readonly<IProps>) {
  const {
    journey,
    step,
    onTaskToggle,
    onBack,
    onNext,
    focusOnMount,
    marker,
    showFinish,
  } = props
  const { t } = useTranslation("plan")
  const titleRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (!focusOnMount) return
    const title = titleRef.current
    if (!title) return
    title.focus({ preventScroll: true })
    const reduceMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches
    title.scrollIntoView?.({
      block: "start",
      behavior: reduceMotion ? "auto" : "smooth",
    })
  }, [focusOnMount])

  const guide = step.content_key ? STEP_GUIDES[step.content_key] : undefined
  const cta = guide?.cta?.(journey)
  const showCta = !!cta && isPathEnabled(cta.to)
  const related = (guide?.related?.() ?? []).filter((link) =>
    isPathEnabled(link.to),
  )
  const readingSeconds = stepReadingSeconds(step, cta?.label)

  return (
    <section
      data-testid="plan-step-card"
      aria-labelledby={`plan-step-${step.id}`}
      className="py-5"
    >
      <div
        className="flex items-start gap-3 px-1"
        data-testid="plan-step-item"
        aria-current="step"
      >
        {marker}
        <div className="min-w-0 flex-1 space-y-1.5">
          <h2
            id={`plan-step-${step.id}`}
            ref={titleRef}
            tabIndex={-1}
            className="scroll-mt-20 text-xl font-semibold leading-tight tracking-[-0.01em] focus:outline-none focus-visible:underline"
          >
            {step.title}
          </h2>
          {step.description && (
            <p className="text-[15px] text-muted-foreground">
              {step.description}
            </p>
          )}
          <p className="text-[13px] text-ink-3">
            {formatReadingTime(readingSeconds)}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-5 sm:pl-8">
        <div className="space-y-0.5">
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
          <Button
            asChild
            size="lg"
            className="h-12 w-full px-4 text-[15px] sm:h-10 sm:w-auto sm:text-sm"
            data-primary-cta
          >
            <Link to={cta.to} params={cta.params} search={cta.search}>
              {cta.label}
              <ArrowRight className="ml-1 h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        )}

        {related.length > 0 && (
          <ul className="space-y-1.5" data-testid="plan-step-related">
            {related.map((link) => (
              <li key={link.to}>
                <Link
                  to={link.to}
                  className="inline-flex items-center gap-1 text-sm font-medium underline underline-offset-4 hover:text-primary"
                >
                  {link.label}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}

        {guide && <LearnMore>{guide.learnMore({ journey, step })}</LearnMore>}

        <div className="flex items-center justify-between gap-3 pt-1">
          <Button
            variant="ghost"
            onClick={onBack}
            disabled={!onBack}
            className="-ml-3 text-muted-foreground"
          >
            <ArrowLeft className="mr-1 h-4 w-4" aria-hidden="true" />
            {t("plan.back")}
          </Button>
          {onNext && (
            <Button
              variant={showCta ? "outline" : "default"}
              onClick={onNext}
              {...(showCta ? {} : { "data-primary-cta": true })}
            >
              {t("plan.nextStep")}
              <ArrowRight className="ml-1 h-4 w-4" aria-hidden="true" />
            </Button>
          )}
          {!onNext && showFinish && (
            <Button
              asChild
              variant={showCta ? "outline" : "default"}
              data-testid="plan-finish"
              {...(showCta ? {} : { "data-primary-cta": true })}
            >
              <Link to="/journeys">{t("plan.done")}</Link>
            </Button>
          )}
        </div>
      </div>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PlanStepCard }
