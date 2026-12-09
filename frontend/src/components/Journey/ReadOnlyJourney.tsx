/**
 * Read-only Journey
 * A saved journey for users without paid access: every step and task can be
 * read and the journey deleted, but nothing can be ticked off (task #312).
 */

import { Link, useNavigate } from "@tanstack/react-router"
import { ArrowLeft, CheckCircle2, Circle, Trash2 } from "lucide-react"
import { useState } from "react"

import { PassUnlockPanel } from "@/components/Pricing"
import { Button } from "@/components/ui/button"
import { useDeleteJourney } from "@/hooks/mutations/useJourneyMutations"
import { useJourney } from "@/hooks/queries"
import useCustomToast from "@/hooks/useCustomToast"
import { DeleteJourneyDialog } from "./DeleteJourneyDialog"

interface IProps {
  journeyId: string
}

const UNLOCK_FEATURES = [
  "Tick off tasks and move through your steps",
  "Start new journeys",
]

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
        showSuccessToast("Journey deleted successfully")
        navigate({ to: "/journeys" })
      },
      onError: () => {
        showErrorToast("Failed to delete journey. Please try again.")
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
        <p className="text-muted-foreground">Journey not found.</p>
        <Link to="/journeys" className="text-sm font-medium underline">
          Back to my journeys
        </Link>
      </div>
    )
  }

  const steps = [...(journey.steps ?? [])].sort(
    (a, b) => a.step_number - b.step_number,
  )

  return (
    <div className="space-y-6" data-testid="journey-read-only">
      <Button variant="ghost" size="sm" className="gap-1" asChild>
        <Link to="/journeys">
          <ArrowLeft className="h-4 w-4" />
          My journeys
        </Link>
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold md:text-3xl">{journey.title}</h1>
          <p className="text-sm text-muted-foreground">
            Read-only without the HeimPath Pass. You can still read and delete
            this journey.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-2"
          onClick={() => setConfirmDelete(true)}
        >
          <Trash2 className="h-4 w-4" />
          Delete journey
        </Button>
      </div>

      <PassUnlockPanel features={UNLOCK_FEATURES} />

      <ol className="space-y-4">
        {steps.map((step) => (
          <li key={step.id} className="rounded-lg border p-4">
            <p className="flex items-center gap-2 font-semibold">
              {step.status === "completed" ? (
                <CheckCircle2
                  className="h-4 w-4 text-primary"
                  aria-label="Completed"
                />
              ) : (
                <Circle
                  className="h-4 w-4 text-muted-foreground"
                  aria-label="Not completed"
                />
              )}
              Step {step.step_number}: {step.title}
            </p>
            {step.description && (
              <p className="mt-1 text-sm text-muted-foreground">
                {step.description}
              </p>
            )}
            {(step.tasks ?? []).length > 0 && (
              <ul className="mt-3 space-y-1 text-sm">
                {[...step.tasks]
                  .sort((a, b) => a.order - b.order)
                  .map((task) => (
                    <li key={task.id} className="flex items-start gap-2">
                      <span aria-hidden="true">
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
        ))}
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
