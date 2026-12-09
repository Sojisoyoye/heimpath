/**
 * Evaluate Property Route
 * Top-level home of the property evaluation calculator — the MVP's core loop.
 */

import { createFileRoute } from "@tanstack/react-router"

import { RequirePaidAccess } from "@/components/Billing/RequirePaidAccess"
import { PropertyEvaluationCalculator } from "@/components/Calculators/PropertyEvaluationCalculator"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/evaluate")({
  component: EvaluatePropertyPage,
  validateSearch: (
    search: Record<string, unknown>,
  ): { price?: number; pass?: string } => {
    const price = Number(search.price)
    return {
      price: Number.isFinite(price) && price > 0 ? price : undefined,
      // "success" after returning from Buyer Pass checkout
      pass: typeof search.pass === "string" ? search.pass : undefined,
    }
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
    <RequirePaidAccess returnPath="/evaluate">
      <div className="space-y-4">
        <PropertyEvaluationCalculator initialPurchasePrice={price} />
        <LegalDisclaimer variant="tax" />
      </div>
    </RequirePaidAccess>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default EvaluatePropertyPage
