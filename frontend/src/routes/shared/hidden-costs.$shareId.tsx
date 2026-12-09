/**
 * Shared Hidden Cost Calculation Page
 * Public read-only view of a shared hidden cost calculation — no auth required.
 */

import { createFileRoute } from "@tanstack/react-router"

import { isValidShareId } from "@/common/utils/shareLinks"
import {
  getSharedStatus,
  SharedResultCta,
  SharedResultPage,
} from "@/components/Calculators/Shared"
import {
  SharedHiddenCostsView,
  TryCalculatorButton,
} from "@/components/Calculators/Shared/HiddenCosts"
import { useHiddenCostByShareId } from "@/hooks/queries/useCalculatorQueries"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/shared/hidden-costs/$shareId")({
  component: SharedHiddenCostsPage,
  head: () => ({
    meta: [{ title: "Shared Hidden Cost Calculation - HeimPath" }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Shared hidden cost calculation page. */
function SharedHiddenCostsPage() {
  const { shareId } = Route.useParams()
  const isValidId = isValidShareId(shareId)
  const query = useHiddenCostByShareId(isValidId ? shareId : "")
  const { data } = query

  return (
    <SharedResultPage
      status={getSharedStatus(isValidId, query)}
      title={data?.name || "Hidden Cost Calculation"}
      kindLabel="hidden cost calculation"
      createdAt={data?.createdAt}
      disclaimerVariant="tax"
      onRetry={() => query.refetch()}
      cta={
        <SharedResultCta
          heading="Calculate your own buying costs on HeimPath"
          description="See transfer tax, notary and agent fees for any German state, and save your results."
          calculatorTab="costs"
          extraAction={<TryCalculatorButton calc={data} />}
        />
      }
    >
      {data && <SharedHiddenCostsView calc={data} />}
    </SharedResultPage>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default SharedHiddenCostsPage
