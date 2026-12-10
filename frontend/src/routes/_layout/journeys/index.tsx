/**
 * Journeys List Page
 * Displays all user journeys
 */

import { createFileRoute, Link } from "@tanstack/react-router"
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
    meta: [{ title: "Buying plans - HeimPath" }],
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
  "Start new plans",
]

const H1 =
  "text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] md:text-[32px]"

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
        showSuccessToast("Plan deleted")
        setDeleteId(null)
      },
      onError: () => {
        showErrorToast("We couldn't delete the plan. Try again.")
      },
    })
  }

  if (readOnly && !isLoading && !error && journeys.length === 0) {
    return <PassPaywall {...PAYWALL} />
  }

  return (
    <div className="mx-auto max-w-[1040px]">
      <div className="mb-5 flex flex-col gap-4 md:mb-8 md:flex-row md:items-end md:justify-between md:gap-6">
        <div>
          <h1 className={H1}>Buying plans</h1>
          <p className="mt-1.5 text-muted-foreground">
            Each plan shows the next step of your purchase.
          </p>
        </div>
        {!readOnly && (
          <Button
            asChild
            size="lg"
            className="h-12 w-full px-4 text-[15px] md:h-10 md:w-auto md:text-sm"
            data-primary-cta
          >
            <Link to="/journeys/new">Start a buying plan</Link>
          </Button>
        )}
      </div>

      {readOnly && (
        <div className="mb-8 space-y-3" data-testid="journeys-read-only">
          <p className="text-sm text-muted-foreground">
            Your plans are read-only without the HeimPath Pass. You can still
            open and delete them.
          </p>
          <PassUnlockPanel features={UNLOCK_FEATURES} />
        </div>
      )}

      {error ? (
        <p className="border-t pt-5 text-destructive" role="alert">
          Your plans didn&apos;t load. Check your connection and try again.
        </p>
      ) : (
        <JourneyList
          journeys={journeys}
          isLoading={isLoading}
          onDelete={setDeleteId}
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
