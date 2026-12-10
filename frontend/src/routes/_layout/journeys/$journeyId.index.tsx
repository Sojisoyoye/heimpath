/**
 * Journey Detail Page
 * Displays a single journey with all steps
 */

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { JOURNEY_PHASES } from "@/common/constants"
import { DeleteJourneyDialog, JourneyDetail } from "@/components/Journey"
import { useDeletePlan } from "@/components/Journey/usePlanActions"
import {
  useUpdateStep,
  useUpdateTask,
} from "@/hooks/mutations/useJourneyMutations"
import { useJourney, useJourneyProgress } from "@/hooks/queries"
import { useCelebration } from "@/hooks/useCelebration"
import { i18next } from "@/i18n"
import type { JourneyPhase } from "@/models/journey"

/******************************************************************************
                              Route
******************************************************************************/

const VALID_PHASES = new Set<string>(JOURNEY_PHASES.map((p) => p.key))

export const Route = createFileRoute("/_layout/journeys/$journeyId/")({
  component: JourneyDetailPage,
  validateSearch: (search: Record<string, unknown>) => ({
    phase: VALID_PHASES.has(String(search.phase ?? ""))
      ? (search.phase as JourneyPhase)
      : undefined,
  }),
  head: () => ({
    meta: [{ title: i18next.t("plan:pageTitle.detail") }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Journey detail page. */
function JourneyDetailPage() {
  const { journeyId } = Route.useParams()
  const { phase: initialPhase } = Route.useSearch()
  const navigate = useNavigate()
  const { t } = useTranslation("plan")

  const {
    data: journey,
    isLoading: isLoadingJourney,
    error: journeyError,
  } = useJourney(journeyId)

  const { data: progress } = useJourneyProgress(journeyId)
  const updateTask = useUpdateTask(journeyId)
  const updateStep = useUpdateStep(journeyId)
  const { deletePlan, isPending } = useDeletePlan()
  useCelebration(journey?.steps ?? [])
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)

  const handleTaskToggle = (
    stepId: string,
    taskId: string,
    isCompleted: boolean,
  ) => {
    updateTask.mutate({ stepId, taskId, data: { is_completed: isCompleted } })
  }

  const handleStepOpen = (stepId: string) => {
    updateStep.mutate({ stepId, data: { status: "in_progress" } })
  }

  const handleDeleteConfirm = () => {
    deletePlan(journeyId, () => navigate({ to: "/journeys" }))
  }

  if (journeyError) {
    return (
      <div className="mx-auto max-w-[760px] py-12">
        <h1 className="text-xl font-semibold">{t("loadError.title")}</h1>
        <p className="mt-2 text-muted-foreground">
          {t("loadError.body")}{" "}
          <Link to="/journeys" className="underline">
            {t("loadError.back")}
          </Link>
        </p>
      </div>
    )
  }

  if (isLoadingJourney || !journey) {
    return <JourneyDetail onTaskToggle={() => {}} isLoading />
  }

  return (
    <>
      <JourneyDetail
        journey={journey}
        progress={progress}
        onTaskToggle={handleTaskToggle}
        onStepOpen={handleStepOpen}
        onDelete={() => setShowDeleteDialog(true)}
        initialPhase={initialPhase}
      />
      <DeleteJourneyDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        onConfirm={handleDeleteConfirm}
        isPending={isPending}
      />
    </>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default JourneyDetailPage
