/**
 * Evaluate Property Route
 * Top-level home of the property evaluation calculator — the MVP's core loop.
 */

import { createFileRoute } from "@tanstack/react-router"

import { hasPaidAccess } from "@/common/constants/passes"
import { PropertyEvaluationCalculator } from "@/components/Calculators/PropertyEvaluationCalculator"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import { PassPaywall } from "@/components/Pricing"
import useAuth from "@/hooks/useAuth"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/evaluate")({
  component: EvaluatePropertyPage,
  validateSearch: (search: Record<string, unknown>): { price?: number } => {
    const price = Number(search.price)
    return { price: Number.isFinite(price) && price > 0 ? price : undefined }
  },
  head: () => ({
    meta: [{ title: "Evaluate a Property - HeimPath" }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Standalone property evaluation page (pass required). */
function EvaluatePropertyPage() {
  const { price } = Route.useSearch()
  const { user } = useAuth()

  // Wait for the user so pass holders never see a paywall flash.
  if (user === undefined) return null
  if (!hasPaidAccess(user)) {
    return (
      <PassPaywall
        title="Evaluate German listings with a HeimPath pass"
        description="Paste a listing or enter the numbers to see cashflow, red flags and the questions to ask, then save every property you compare."
      />
    )
  }

  return (
    <div className="space-y-4">
      <PropertyEvaluationCalculator initialPurchasePrice={price} />
      <LegalDisclaimer variant="tax" />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default EvaluatePropertyPage
