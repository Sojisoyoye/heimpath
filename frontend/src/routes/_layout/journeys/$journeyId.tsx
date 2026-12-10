/**
 * Journey Layout Route
 * Parent route for journey detail and its child routes (e.g. property evaluation)
 */

import { createFileRoute, Outlet } from "@tanstack/react-router"
import { hasPaidAccess } from "@/common/constants/passes"
import { ReadOnlyJourney } from "@/components/Journey/ReadOnlyJourney"
import { AccessCheckError } from "@/components/Pricing"
import useAuth from "@/hooks/useAuth"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/journeys/$journeyId")({
  component: GatedJourneyLayout,
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Layout wrapper that renders child routes. */
function JourneyLayout() {
  return <Outlet />
}

/**
 * JourneyLayout for pass holders; without a pass the saved journey is shown
 * read-only with delete, in place of every child route (#312).
 */
function GatedJourneyLayout() {
  const { journeyId } = Route.useParams()
  const { user, userError } = useAuth()
  if (user === undefined && userError) return <AccessCheckError />
  // Wait for the user so pass holders never see the read-only view flash.
  if (user === undefined) return null
  if (!hasPaidAccess(user)) return <ReadOnlyJourney journeyId={journeyId} />
  return <JourneyLayout />
}

/******************************************************************************
                              Export
******************************************************************************/

export default JourneyLayout
