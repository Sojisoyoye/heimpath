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
  sharedResultHead,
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
  head: () =>
    sharedResultHead({
      title: "Shared Hidden Cost Calculation - HeimPath",
      description:
        "A calculation of the buying costs of an apartment in Germany, shared on HeimPath.",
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
        <SharedResultCta extraAction={<TryCalculatorButton calc={data} />} />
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
