import { createFileRoute, notFound } from "@tanstack/react-router"

import { getTransferTaxStateBySlug } from "@/common/constants/grunderwerbsteuer"
import { ogImageKey } from "@/common/seo"
import NotFound from "@/components/Common/NotFound"
import { StateTransferTaxPage } from "@/components/Tools/Grunderwerbsteuer/StateTransferTaxPage"
import {
  formatRate,
  inState,
  stateLabel,
} from "@/components/Tools/Grunderwerbsteuer/stateFaqs"
import { toolsMeta } from "@/components/Tools/toolsMeta"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/tools/grunderwerbsteuer/$state")({
  loader: ({ params }) => {
    const state = getTransferTaxStateBySlug(params.state)
    if (!state) throw notFound()
    return state
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return {}
    const values = {
      state: stateLabel(loaderData),
      inState: inState(loaderData),
      germanName: loaderData.name,
      rate: formatRate(loaderData.rate),
    }
    return toolsMeta(
      i18next.t("tools:transferTax.state.meta.title", values),
      i18next.t("tools:transferTax.state.meta.description", values),
      `/tools/grunderwerbsteuer/${params.state}`,
      ogImageKey(`grunderwerbsteuer-${params.state}`, "grunderwerbsteuer"),
    )
  },
  component: StatePage,
  notFoundComponent: () => <NotFound />,
})

/******************************************************************************
                              Components
******************************************************************************/

function StatePage() {
  const state = Route.useLoaderData()
  return <StateTransferTaxPage state={state} />
}
