/**
 * Shared Financing Assessment Page
 * Public read-only view of a shared mortgage eligibility assessment — no auth
 * required. Shows the score, estimates and checklist only, never the
 * applicant's inputs.
 */

import { createFileRoute } from "@tanstack/react-router"

import { isValidShareId } from "@/common/utils/shareLinks"
import {
  getSharedStatus,
  SharedResultCta,
  SharedResultPage,
} from "@/components/Calculators/Shared"
import { SharedAssessmentView } from "@/components/Calculators/Shared/Financing"
import { useFinancingByShareId } from "@/hooks/queries/useCalculatorQueries"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/shared/financing/$shareId")({
  component: SharedFinancingPage,
  head: () => ({
    meta: [{ title: "Shared Mortgage Eligibility Assessment - HeimPath" }],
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
      cta={
        <SharedResultCta
          heading="Check your own mortgage eligibility on HeimPath"
          description="Get a numeric eligibility score, loan estimates and a document checklist for buying in Germany as a foreigner."
          calculatorTab="eligibility"
        />
      }
    >
      {data && <SharedAssessmentView assessment={data} />}
    </SharedResultPage>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default SharedFinancingPage
