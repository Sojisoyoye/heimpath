/**
 * Shared Property Evaluation Page
 * Public read-only view of a shared property evaluation — no auth required.
 */

import { createFileRoute, Link } from "@tanstack/react-router"
import { AlertCircle, Loader2 } from "lucide-react"
import { isValidShareId } from "@/common/utils/shareLinks"
import {
  AnnualCashflowTable,
  EvaluationSection,
} from "@/components/Calculators/PropertyEvaluationCalculator/sections"
import {
  SharedEvaluationCta,
  SharedEvaluationInputs,
} from "@/components/Calculators/Shared/Evaluation"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import { Button } from "@/components/ui/button"
import { usePropertyEvaluationByShareId } from "@/hooks/queries/useCalculatorQueries"

export const Route = createFileRoute("/shared/evaluation/$shareId")({
  component: SharedEvaluationPage,
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Shared evaluation page. */
function SharedEvaluationPage() {
  const { shareId } = Route.useParams()
  const { data, isLoading, isError } = usePropertyEvaluationByShareId(
    isValidShareId(shareId) ? shareId : "",
  )

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (isError || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <AlertCircle className="mx-auto h-12 w-12 text-muted-foreground" />
          <h1 className="text-xl font-semibold">Evaluation not found</h1>
          <p className="text-muted-foreground">
            This shared evaluation link may be invalid or expired.
          </p>
          <Button variant="outline" asChild>
            <Link to="/">Go to Home</Link>
          </Button>
        </div>
      </div>
    )
  }

  const evaluation = data
  const isOwnerOccupier =
    evaluation.results.totalColdRentMonthly === 0 &&
    evaluation.results.warmRentMonthly === 0

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-5xl space-y-6 p-6 md:p-8">
        {/* Header */}
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">
            {evaluation.name || "Property Evaluation"}
          </h1>
          <p className="text-sm text-muted-foreground">
            Shared property evaluation — read-only view
          </p>
        </div>

        {/* Input Summary */}
        <SharedEvaluationInputs evaluation={evaluation} />

        {/* Results */}
        <EvaluationSection
          results={evaluation.results}
          isOwnerOccupier={isOwnerOccupier}
        />

        {/* Annual Cashflow Table */}
        {!isOwnerOccupier && evaluation.results.annualRows.length > 0 && (
          <AnnualCashflowTable rows={evaluation.results.annualRows} />
        )}

        <LegalDisclaimer variant="tax" />

        {/* CTA Footer */}
        <SharedEvaluationCta />
      </div>
    </div>
  )
}
