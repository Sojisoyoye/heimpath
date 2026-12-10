/**
 * New Journey Page
 * Quick start for a buying plan (rental wizard when that flag is on)
 */

import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { FEATURES } from "@/common/constants/features"
import { JourneyWizard } from "@/components/Journey"
import { BackToPlansLink } from "@/components/Journey/JourneyPlan/PlanHeader"
import { PassGate } from "@/components/Pricing"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/journeys/new")({
  component: GatedNewJourneyPage,
  head: () => ({
    meta: [{ title: i18next.t("plan:pageTitle.new") }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. New journey page with wizard. */
function NewJourneyPage() {
  const { t } = useTranslation("plan")
  return (
    <div className="mx-auto max-w-[760px]">
      <BackToPlansLink />
      <h1 className="mt-2 text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] md:text-[32px]">
        {FEATURES.rentalJourney ? t("new.titleRental") : t("new.title")}
      </h1>
      <p className="mt-1.5 text-muted-foreground">
        {FEATURES.rentalJourney ? t("new.subtitleRental") : t("new.subtitle")}
      </p>

      <JourneyWizard className="mt-8" />
    </div>
  )
}

/** NewJourneyPage behind the pass paywall (#312). */
function GatedNewJourneyPage() {
  const { t } = useTranslation("plan")
  return (
    <PassGate title={t("paywall.title")} description={t("paywall.description")}>
      <NewJourneyPage />
    </PassGate>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default NewJourneyPage
