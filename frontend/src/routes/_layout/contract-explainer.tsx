/**
 * Contract Explainer Route
 * AI-powered Kaufvertrag clause-by-clause analysis
 */

import { createFileRoute } from "@tanstack/react-router"
import { requireFeature } from "@/common/utils/featureGuard"
import { ContractExplainerPage } from "@/components/ContractExplainer/ContractExplainerPage"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/contract-explainer")({
  component: ContractExplainerPage,
  beforeLoad: requireFeature("contractExplainer"),
  head: () => ({
    meta: [{ title: i18next.t("contract:pageTitle") }],
  }),
})

/******************************************************************************
                              Export
******************************************************************************/

export default ContractExplainerPage
