/**
 * Shared Financing Assessment Page
 * Public read-only view of a shared mortgage eligibility assessment — no auth
 * required. Shows the overall score, likelihood and a max-loan range only.
 */

import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { isValidShareId } from "@/common/utils/shareLinks"
import {
  getSharedStatus,
  SharedResultCta,
  SharedResultPage,
  sharedResultHead,
} from "@/components/Calculators/Shared"
import { SharedAssessmentView } from "@/components/Calculators/Shared/Financing"
import { useFinancingByShareId } from "@/hooks/queries/useCalculatorQueries"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/shared/financing/$shareId")({
  component: SharedFinancingPage,
  head: ({ params }) =>
    sharedResultHead({
      title: i18next.t("calculators:sharedPages.financing.title"),
      description: i18next.t("calculators:sharedPages.financing.description"),
      image: {
        kind: "financing",
        shareId: params.shareId,
        alt: i18next.t("calculators:sharedPages.financing.imageAlt"),
      },
    }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Shared financing assessment page. */
function SharedFinancingPage() {
  const { t } = useTranslation("calculators")
  const { shareId } = Route.useParams()
  const isValidId = isValidShareId(shareId)
  const query = useFinancingByShareId(isValidId ? shareId : "")
  const { data } = query

  return (
    <SharedResultPage
      status={getSharedStatus(isValidId, query)}
      title={data?.name || t("sharedPages.financing.fallback")}
      kindLabel={t("sharedPages.financing.kind")}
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
