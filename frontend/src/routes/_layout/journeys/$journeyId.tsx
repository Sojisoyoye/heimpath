/**
 * Journey Layout Route
 * Parent route for journey detail and its child routes (e.g. property evaluation)
 */

import { createFileRoute, Outlet } from "@tanstack/react-router"
import { PassGate } from "@/components/Pricing"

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

/** JourneyLayout behind the pass paywall (#312). */
function GatedJourneyLayout() {
  return (
    <PassGate
      title="Your buying journey comes with the HeimPath Pass"
      description="Get personalised steps, checklists and deadlines for your purchase, from first viewing to the keys."
    >
      <JourneyLayout />
    </PassGate>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default JourneyLayout
