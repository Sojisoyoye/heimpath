/**
 * Read-only Journey
 * A saved journey for users without paid access: every step and task can be
 * read and the journey deleted, but nothing can be ticked off (task #312).
 */

import { Link, useNavigate } from "@tanstack/react-router"
import { Check } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"

import { PassUnlockPanel } from "@/components/Pricing"
import { useJourney } from "@/hooks/queries"
import { DeleteJourneyDialog } from "./DeleteJourneyDialog"
import { PlanHeader } from "./JourneyPlan/PlanHeader"
import { PlanSegments } from "./JourneyPlan/PlanSegments"
import { planPosition } from "./JourneyPlan/planSummary"
import { useDeletePlan, usePlanUnlockFeatures } from "./usePlanActions"

interface IProps {
  journeyId: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Saved journey, read-only, with delete. */
function ReadOnlyJourney(props: IProps) {
  const { journeyId } = props
  const { t } = useTranslation("plan")
  const navigate = useNavigate()
  const { data: journey, isLoading, error } = useJourney(journeyId)
  const { deletePlan, isPending } = useDeletePlan()
  const unlockFeatures = usePlanUnlockFeatures()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const handleDelete = () => {
    deletePlan(journeyId, () => navigate({ to: "/journeys" }))
  }

  if (isLoading) {
    return (
      <div className="py-16 text-center text-muted-foreground">
        {t("readOnly.loading")}
      </div>
    )
  }
  if (error || !journey) {
    return (
      <div className="space-y-4 py-16 text-center">
        <p className="text-muted-foreground">{t("loadError.short")}</p>
        <Link to="/journeys" className="text-sm font-medium underline">
          {t("loadError.back")}
        </Link>
      </div>
    )
  }

  const steps = [...(journey.steps ?? [])].sort(
    (a, b) => a.step_number - b.step_number,
  )

  const position = planPosition(journey)

  return (
    <div className="mx-auto max-w-[760px]" data-testid="journey-read-only">
      <PlanHeader journey={journey} onDelete={() => setConfirmDelete(true)} />

      <p className="mt-6 text-sm text-muted-foreground">
        {t("readOnly.notice")}
      </p>
      <PassUnlockPanel features={unlockFeatures} className="mt-3" />

      <div className="mt-8 space-y-2.5">
        <p className="text-sm font-medium">
          {t("progress.stepOf", {
            current: position.stepNumber,
            total: position.total,
          })}
        </p>
        <PlanSegments completed={position.completed} total={position.total} />
      </div>

      <ol aria-label={t("plan.ariaLabel")} className="mt-8 border-t">
        {steps.map((step) => {
          const isDone = step.status === "completed"
          return (
            <li key={step.id} className="border-b py-4">
              <p className="flex items-start gap-3 font-medium">
                <span className="tabular-nums flex size-6 shrink-0 items-center justify-center rounded-full border text-xs text-muted-foreground">
                  {isDone ? (
                    <Check
                      className="h-3.5 w-3.5"
                      aria-label={t("plan.done")}
                    />
                  ) : (
                    step.step_number
                  )}
                </span>
                <span className={isDone ? "text-muted-foreground" : undefined}>
                  {step.title}
                </span>
              </p>
              {step.description && (
                <p className="mt-1 pl-9 text-sm text-muted-foreground">
                  {step.description}
                </p>
              )}
              {(step.tasks ?? []).length > 0 && (
                <ul className="mt-2 space-y-1 pl-9 text-sm">
                  {[...step.tasks]
                    .sort((a, b) => a.order - b.order)
                    .map((task) => (
                      <li key={task.id} className="flex items-start gap-2">
                        <span aria-hidden="true" className="text-ink-3">
                          {task.is_completed ? "☑" : "☐"}
                        </span>
                        <span
                          className={
                            task.is_completed
                              ? "text-muted-foreground line-through"
                              : undefined
                          }
                        >
                          {task.title}
                          <span className="sr-only">
                            {task.is_completed
                              ? t("readOnly.taskDone")
                              : t("readOnly.taskOpen")}
                          </span>
                        </span>
                      </li>
                    ))}
                </ul>
              )}
            </li>
          )
        })}
      </ol>

      <DeleteJourneyDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        onConfirm={handleDelete}
        isPending={isPending}
      />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ReadOnlyJourney }
