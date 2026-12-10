/**
 * New Journey Page
 * Quick start for a buying plan (rental wizard when that flag is on)
 */

import { createFileRoute, Link } from "@tanstack/react-router"
import { ArrowLeft } from "lucide-react"
import { FEATURES } from "@/common/constants/features"
import { JourneyWizard } from "@/components/Journey"
import { PassGate } from "@/components/Pricing"
import { Button } from "@/components/ui/button"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/journeys/new")({
  component: GatedNewJourneyPage,
  head: () => ({
    meta: [{ title: "Create Journey - HeimPath" }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. New journey page with wizard. */
function NewJourneyPage() {
  return (
    <div className="space-y-6">
      <div className="relative text-center">
        <Button
          variant="ghost"
          size="icon"
          asChild
          className="absolute left-0 top-0"
        >
          <Link to="/journeys" aria-label="Back to my journeys">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <h1 className="text-2xl font-bold">
          {FEATURES.rentalJourney
            ? "Start your journey"
            : "Create your buying plan"}
        </h1>
        <p className="text-muted-foreground">
          {FEATURES.rentalJourney
            ? "Choose buying or renting. Your step-by-step plan appears next."
            : "Answer up to 3 questions. Your step-by-step plan appears next."}
        </p>
      </div>

      <JourneyWizard className="mx-auto max-w-4xl" />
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
