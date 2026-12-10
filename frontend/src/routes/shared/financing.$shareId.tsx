/**
 * Shared Financing Assessment Page
 * Public read-only view of a shared mortgage eligibility assessment — no auth
 * required. Shows the overall score, likelihood and a max-loan range only.
 */

import { createFileRoute } from "@tanstack/react-router"

import { isValidShareId } from "@/common/utils/shareLinks"
import {
  getSharedStatus,
  SharedResultCta,
  SharedResultPage,
  sharedResultHead,
} from "@/components/Calculators/Shared"
import { SharedAssessmentView } from "@/components/Calculators/Shared/Financing"
import { useFinancingByShareId } from "@/hooks/queries/useCalculatorQueries"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/shared/financing/$shareId")({
  component: SharedFinancingPage,
  head: ({ params }) =>
    sharedResultHead({
      title: "Shared Mortgage Eligibility Assessment - HeimPath",
      description:
        "A mortgage eligibility check shared on HeimPath: score, likelihood and a loan range.",
      image: {
        kind: "financing",
        shareId: params.shareId,
        alt: "HeimPath mortgage eligibility check: likelihood and score",
      },
    }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Shared financing assessment page. */
function SharedFinancingPage() {
  const { shareId } = Route.useParams()
  const isValidId = isValidShareId(shareId)
  const query = useFinancingByShareId(isValidId ? shareId : "")
  const { data } = query

  return (
    <SharedResultPage
      status={getSharedStatus(isValidId, query)}
      title={data?.name || "Mortgage Eligibility Assessment"}
      kindLabel="mortgage eligibility assessment"
      createdAt={data?.createdAt}
      disclaimerVariant="financial"
      onRetry={() => query.refetch()}
      cta={<SharedResultCta />}
    >
      {data && <SharedAssessmentView assessment={data} />}
    </SharedResultPage>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default SharedFinancingPage
