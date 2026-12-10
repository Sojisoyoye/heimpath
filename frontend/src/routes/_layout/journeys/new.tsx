/**
 * New Journey Page
 * Quick start for a buying plan (rental wizard when that flag is on)
 */

import { createFileRoute, Link } from "@tanstack/react-router"
import { ArrowLeft } from "lucide-react"
import { FEATURES } from "@/common/constants/features"
import { JourneyWizard } from "@/components/Journey"
import { PassGate } from "@/components/Pricing"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/journeys/new")({
  component: GatedNewJourneyPage,
  head: () => ({
    meta: [{ title: "Create a buying plan - HeimPath" }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. New journey page with wizard. */
function NewJourneyPage() {
  return (
    <div className="mx-auto max-w-[760px]">
      <Link
        to="/journeys"
        className="-ml-1 inline-flex min-h-[44px] items-center gap-1.5 rounded-md px-1 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Buying plans
      </Link>
      <h1 className="mt-2 text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] md:text-[32px]">
        {FEATURES.rentalJourney
          ? "Start your journey"
          : "Create your buying plan"}
      </h1>
      <p className="mt-1.5 text-muted-foreground">
        {FEATURES.rentalJourney
          ? "Choose buying or renting. Your step-by-step plan appears next."
          : "Answer up to 3 questions. Your seven-step plan appears next."}
      </p>

      <JourneyWizard className="mt-8" />
    </div>
  )
}

/** NewJourneyPage behind the pass paywall (#312). */
function GatedNewJourneyPage() {
  return (
    <PassGate
      title="Your buying journey comes with the HeimPath Pass"
      description="Get personalised steps, checklists and deadlines for your purchase, from first viewing to the keys."
    >
      <NewJourneyPage />
    </PassGate>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default NewJourneyPage
