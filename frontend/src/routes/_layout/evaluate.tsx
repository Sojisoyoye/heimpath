/**
 * Evaluate Property Route
 * Top-level home of the property evaluation calculator — the MVP's core loop.
 */

import { createFileRoute } from "@tanstack/react-router"

import { PropertyEvaluationCalculator } from "@/components/Calculators/PropertyEvaluationCalculator"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"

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

/** Default component. Standalone property evaluation page. */
function EvaluatePropertyPage() {
  const { price } = Route.useSearch()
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
