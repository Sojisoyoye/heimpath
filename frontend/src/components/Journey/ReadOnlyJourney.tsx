/**
 * Read-only Journey
 * A saved journey for users without paid access: every step and task can be
 * read and the journey deleted, but nothing can be ticked off (task #312).
 */

import { Link, useNavigate } from "@tanstack/react-router"
import { ArrowLeft, Check } from "lucide-react"
import { useState } from "react"

import { PassUnlockPanel } from "@/components/Pricing"
import { useDeleteJourney } from "@/hooks/mutations/useJourneyMutations"
import { useJourney } from "@/hooks/queries"
import useCustomToast from "@/hooks/useCustomToast"
import { DeleteJourneyDialog } from "./DeleteJourneyDialog"
import { PlanMenu } from "./JourneyPlan/PlanMenu"
import { PlanSegments } from "./JourneyPlan/PlanSegments"
import { planMetaLine, planPosition } from "./JourneyPlan/planSummary"

interface IProps {
  journeyId: string
}

const UNLOCK_FEATURES = [
  "Tick off tasks and move through your steps",
  "Start new plans",
]

const H1 =
  "text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] md:text-[32px]"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Saved journey, read-only, with delete. */
function ReadOnlyJourney(props: IProps) {
  const { journeyId } = props
  const navigate = useNavigate()
  const { data: journey, isLoading, error } = useJourney(journeyId)
  const deleteJourney = useDeleteJourney()
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const handleDelete = () => {
    deleteJourney.mutate(journeyId, {
      onSuccess: () => {
        showSuccessToast("Plan deleted")
        navigate({ to: "/journeys" })
      },
      onError: () => {
        showErrorToast("We couldn't delete the plan. Try again.")
      },
    })
  }

  if (isLoading) {
    return (
      <div className="py-16 text-center text-muted-foreground">Loading…</div>
    )
  }
  if (error || !journey) {
    return (
      <div className="space-y-4 py-16 text-center">
        <p className="text-muted-foreground">This plan didn&apos;t load.</p>
        <Link to="/journeys" className="text-sm font-medium underline">
          Back to your plans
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
          <p className="mt-1.5 text-sm text-muted-foreground">
            {planMetaLine(journey)}
          </p>
        </div>
        <PlanMenu onDelete={() => setConfirmDelete(true)} />
      </div>

      <p className="mt-6 text-sm text-muted-foreground">
        Read-only without the HeimPath Pass. You can still read and delete this
        plan.
      </p>
      <PassUnlockPanel features={UNLOCK_FEATURES} className="mt-3" />

      <div className="mt-8 space-y-2.5">
        <p className="text-sm font-medium">
          Step {position.stepNumber} of {position.total}
        </p>
        <PlanSegments completed={position.completed} total={position.total} />
      </div>

      <ol aria-label="Your plan" className="mt-8 border-t">
        {steps.map((step) => {
          const isDone = step.status === "completed"
          return (
            <li key={step.id} className="border-b py-4">
              <p className="flex items-start gap-3 font-medium">
                <span className="tabular-nums flex size-6 shrink-0 items-center justify-center rounded-full border text-xs text-muted-foreground">
                  {isDone ? (
                    <Check className="h-3.5 w-3.5" aria-label="Done" />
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
                            {task.is_completed ? " (done)" : " (open)"}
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
        isPending={deleteJourney.isPending}
      />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ReadOnlyJourney }
