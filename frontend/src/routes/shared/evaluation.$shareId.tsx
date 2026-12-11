/**
 * Shared Property Evaluation Page
 * Public read-only view of a shared property evaluation — no auth required.
 * Shows property-level figures before tax only, never the address or the
 * owner's tax situation.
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
import {
  SharedEvaluationVerdict,
  SharedEvaluationView,
} from "@/components/Calculators/Shared/Evaluation"
import { usePropertyEvaluationByShareId } from "@/hooks/queries/useCalculatorQueries"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/shared/evaluation/$shareId")({
  component: SharedEvaluationPage,
  head: ({ params }) =>
    sharedResultHead({
      title: i18next.t("calculators:sharedPages.evaluation.title"),
      description: i18next.t("calculators:sharedPages.evaluation.description"),
      image: {
        kind: "evaluation",
        shareId: params.shareId,
        alt: i18next.t("calculators:sharedPages.evaluation.imageAlt"),
      },
    }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Shared property evaluation page. */
function SharedEvaluationPage() {
  const { t } = useTranslation("calculators")
  const { shareId } = Route.useParams()
  const isValidId = isValidShareId(shareId)
  const query = usePropertyEvaluationByShareId(isValidId ? shareId : "")
  const { data } = query

  return (
    <SharedResultPage
      status={getSharedStatus(isValidId, query)}
      title={data?.name || t("sharedPages.evaluation.fallback")}
      kindLabel={t("sharedPages.evaluation.kind")}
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
