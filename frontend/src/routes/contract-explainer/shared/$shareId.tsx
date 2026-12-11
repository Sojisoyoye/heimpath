/**
 * Shared Contract Analysis Route
 * Public read-only page behind the explainer's Share link
 * (/contract-explainer/shared/<shareId>). No auth guard: recipients may not
 * have an account. Outside the /shared layout, so it sets noindex itself
 * (vercel.json also sends X-Robots-Tag: noindex for this path).
 */

import { createFileRoute } from "@tanstack/react-router"

import { sharedResultHead } from "@/components/Calculators/Shared"
import { SharedContractAnalysis } from "@/components/ContractExplainer/SharedContractAnalysis"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/contract-explainer/shared/$shareId")({
  component: SharedContractAnalysisPage,
  head: () => {
    const head = sharedResultHead({
      title: i18next.t("contract:shared.pageTitle"),
      description: i18next.t("contract:shared.pageDescription"),
    })
    return {
      ...head,
      meta: [...head.meta, { name: "robots", content: "noindex, nofollow" }],
    }
  },
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Shared contract analysis page. */
function SharedContractAnalysisPage() {
  const { shareId } = Route.useParams()
  return <SharedContractAnalysis shareId={shareId} />
}

/******************************************************************************
                              Export
******************************************************************************/

export default SharedContractAnalysisPage
