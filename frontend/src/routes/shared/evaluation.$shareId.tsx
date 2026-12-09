/**
 * Shared Property Evaluation Page
 * Public read-only view of a shared property evaluation — no auth required.
 * Shows property-level figures before tax only, never the address or the
 * owner's tax situation.
 */

import { createFileRoute } from "@tanstack/react-router"

import { isValidShareId } from "@/common/utils/shareLinks"
import {
  getSharedStatus,
  SharedResultCta,
  SharedResultPage,
} from "@/components/Calculators/Shared"
import { SharedEvaluationView } from "@/components/Calculators/Shared/Evaluation"
import { usePropertyEvaluationByShareId } from "@/hooks/queries/useCalculatorQueries"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/shared/evaluation/$shareId")({
  component: SharedEvaluationPage,
  head: () => ({
    meta: [{ title: "Shared Property Evaluation - HeimPath" }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Shared property evaluation page. */
function SharedEvaluationPage() {
  const { shareId } = Route.useParams()
  const isValidId = isValidShareId(shareId)
  const query = usePropertyEvaluationByShareId(isValidId ? shareId : "")
  const { data } = query

  return (
    <SharedResultPage
      status={getSharedStatus(isValidId, query)}
      title={data?.name || "Property Evaluation"}
      kindLabel="property evaluation"
      createdAt={data?.createdAt}
      disclaimerVariant="financial"
      onRetry={() => query.refetch()}
      cta={
        <SharedResultCta
          heading="Evaluate your own property on HeimPath"
          description="Analyze cashflow, yield and returns of any German property, including the tax effects for your situation."
          calculatorTab="property-evaluation"
        />
      }
    >
      {data && <SharedEvaluationView evaluation={data} />}
    </SharedResultPage>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default SharedEvaluationPage
