import { createFileRoute, notFound } from "@tanstack/react-router"

import { getTransferTaxStateBySlug } from "@/common/constants/grunderwerbsteuer"
import { ogImageKey } from "@/common/seo"
import NotFound from "@/components/Common/NotFound"
import { StateTransferTaxPage } from "@/components/Tools/Grunderwerbsteuer/StateTransferTaxPage"
import { toolsMeta } from "@/components/Tools/toolsMeta"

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
    const rate = `${loaderData.rate.toFixed(1)}%`
    return toolsMeta(
      `Grunderwerbsteuer ${loaderData.nameEn} 2026: ${rate} Transfer Tax - HeimPath`,
      `Property transfer tax in ${loaderData.nameEn} (${loaderData.name}) is ${rate}. See what you pay at common prices, calculate your total buying costs and get answers in English.`,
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
