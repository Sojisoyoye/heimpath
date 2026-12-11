/**
 * Shared Hidden Cost Calculation Page
 * Public read-only view of a shared hidden cost calculation — no auth required.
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
  SharedHiddenCostsView,
  TryCalculatorButton,
} from "@/components/Calculators/Shared/HiddenCosts"
import { useHiddenCostByShareId } from "@/hooks/queries/useCalculatorQueries"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/shared/hidden-costs/$shareId")({
  component: SharedHiddenCostsPage,
  head: () =>
    sharedResultHead({
      title: i18next.t("calculators:sharedPages.hiddenCosts.title"),
      description: i18next.t("calculators:sharedPages.hiddenCosts.description"),
    }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Shared hidden cost calculation page. */
function SharedHiddenCostsPage() {
  const { t } = useTranslation("calculators")
  const { shareId } = Route.useParams()
  const isValidId = isValidShareId(shareId)
  const query = useHiddenCostByShareId(isValidId ? shareId : "")
  const { data } = query

  return (
    <SharedResultPage
      status={getSharedStatus(isValidId, query)}
      title={data?.name || t("sharedPages.hiddenCosts.fallback")}
      kindLabel={t("sharedPages.hiddenCosts.kind")}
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
