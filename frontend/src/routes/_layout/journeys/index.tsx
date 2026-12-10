/**
 * Journeys List Page
 * Displays all user journeys
 */

import { createFileRoute, Link } from "@tanstack/react-router"
import { Plus } from "lucide-react"
import { useState } from "react"
import { hasPaidAccess } from "@/common/constants/passes"
import { DeleteJourneyDialog, JourneyList } from "@/components/Journey"
import {
  AccessCheckError,
  PassPaywall,
  PassUnlockPanel,
} from "@/components/Pricing"
import { Button } from "@/components/ui/button"
import { useDeleteJourney } from "@/hooks/mutations/useJourneyMutations"
import { useJourneys } from "@/hooks/queries"
import useAuth from "@/hooks/useAuth"
import useCustomToast from "@/hooks/useCustomToast"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/journeys/")({
  component: GatedJourneysPage,
  head: () => ({
    meta: [{ title: "My Journeys - HeimPath" }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

const PAYWALL = {
  title: "Your buying journey comes with the HeimPath Pass",
  description:
    "Get personalised steps, checklists and deadlines for your purchase, from first viewing to the keys.",
}

const UNLOCK_FEATURES = [
  "Tick off tasks and move through your steps",
  "Start new journeys",
]

/** Default component. Journeys list page; read-only without a pass (#312). */
function JourneysPage(props: Readonly<{ readOnly?: boolean }>) {
  const { readOnly = false } = props
  const { data: journeys = [], isLoading, error } = useJourneys()
  const deleteJourney = useDeleteJourney()
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const handleDeleteConfirm = () => {
    if (!deleteId) return
    deleteJourney.mutate(deleteId, {
      onSuccess: () => {
        showSuccessToast("Journey deleted successfully")
        setDeleteId(null)
      },
      onError: () => {
        showErrorToast("Failed to delete journey. Please try again.")
      },
    })
  }

  if (readOnly && !isLoading && !error && journeys.length === 0) {
    return <PassPaywall {...PAYWALL} />
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">My Journeys</h1>
          <p className="text-muted-foreground">
            Track your property buying progress
          </p>
        </div>
        {!readOnly && (
          <Button asChild className="gap-2">
            <Link to="/journeys/new">
              <Plus className="h-4 w-4" />
              Start a buying plan
            </Link>
          </Button>
        )}
      </div>

      {readOnly && (
        <div className="space-y-3" data-testid="journeys-read-only">
          <p className="text-sm text-muted-foreground">
            Your journeys are read-only without the HeimPath Pass. You can still
            open and delete them.
          </p>
          <PassUnlockPanel features={UNLOCK_FEATURES} />
        </div>
      )}

      {error ? (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-center">
          <p className="text-destructive">
            Failed to load journeys. Please try again.
          </p>
        </div>
      ) : (
        <JourneyList
          journeys={journeys}
          isLoading={isLoading}
          onDelete={setDeleteId}
          readOnly={readOnly}
        />
      )}

      <DeleteJourneyDialog
        open={deleteId !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null)
        }}
        onConfirm={handleDeleteConfirm}
        isPending={deleteJourney.isPending}
      />
    </div>
  )
}

/**
 * JourneysPage for pass holders; without a pass, existing journeys are
 * read-only (view, delete) and new users see the paywall (#312).
 */
function GatedJourneysPage() {
  const { user, userError } = useAuth()
  if (user === undefined && userError) return <AccessCheckError />
  // Wait for the user so pass holders never see the read-only view flash.
  if (user === undefined) return null
  return <JourneysPage readOnly={!hasPaidAccess(user)} />
}

/******************************************************************************
                              Export
******************************************************************************/

export default JourneysPage
