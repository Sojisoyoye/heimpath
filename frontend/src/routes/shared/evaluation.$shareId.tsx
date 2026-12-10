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
  sharedResultHead,
} from "@/components/Calculators/Shared"
import {
  SharedEvaluationVerdict,
  SharedEvaluationView,
} from "@/components/Calculators/Shared/Evaluation"
import { usePropertyEvaluationByShareId } from "@/hooks/queries/useCalculatorQueries"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/shared/evaluation/$shareId")({
  component: SharedEvaluationPage,
  head: ({ params }) =>
    sharedResultHead({
      title: "Shared Property Evaluation - HeimPath",
      description:
        "A property evaluation shared on HeimPath: monthly cashflow and yield before tax.",
      image: {
        kind: "evaluation",
        shareId: params.shareId,
        alt: "HeimPath property evaluation: verdict and key figures before tax",
      },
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
      summary={data && <SharedEvaluationVerdict evaluation={data} />}
      cta={<SharedResultCta />}
    >
      {data && <SharedEvaluationView evaluation={data} />}
    </SharedResultPage>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default SharedEvaluationPage
