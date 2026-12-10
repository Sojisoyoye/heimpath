/**
 * Evaluate Property Route
 * Top-level home of the property evaluation calculator — the MVP's core loop.
 */

import { createFileRoute } from "@tanstack/react-router"

import { PropertyEvaluationCalculator } from "@/components/Calculators/PropertyEvaluationCalculator"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/evaluate")({
  component: EvaluatePropertyPage,
  validateSearch: (
    search: Record<string, unknown>,
  ): { price?: number; evaluation?: string } => {
    const price = Number(search.price)
    return {
      price: Number.isFinite(price) && price > 0 ? price : undefined,
      // A saved evaluation's id, from "Your properties"
      evaluation:
        typeof search.evaluation === "string" && search.evaluation
          ? search.evaluation
          : undefined,
    }
  },
  head: () => ({
    meta: [{ title: i18next.t("evaluate:page.title") }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/**
 * Default component. Standalone property evaluation page. Free for everyone:
 * without the pass it shows the free result and one unlock section (#312).
 * The disclaimer is part of the calculator, above the mobile result bar.
 */
function EvaluatePropertyPage() {
  const { price, evaluation } = Route.useSearch()

  return (
    <PropertyEvaluationCalculator
      // Remount per saved evaluation so its numbers replace the current ones
      key={evaluation ?? "new"}
      initialPurchasePrice={price}
      evaluationId={evaluation}
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default EvaluatePropertyPage
