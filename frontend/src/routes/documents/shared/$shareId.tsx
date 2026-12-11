/**
 * Shared Document Route
 * Public read-only page behind the Documents Share link
 * (/documents/shared/<shareId>). No auth guard: recipients may not have an
 * account. Outside the /shared layout, so it sets noindex itself
 * (vercel.json also sends X-Robots-Tag: noindex for this path).
 */

import { createFileRoute } from "@tanstack/react-router"

import { sharedResultHead } from "@/components/Calculators/Shared"
import { SharedDocument } from "@/components/Documents/SharedDocument"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/documents/shared/$shareId")({
  component: SharedDocumentPage,
  head: () => {
    const head = sharedResultHead({
      title: i18next.t("documents:shared.pageTitle"),
      description: i18next.t("documents:shared.pageDescription"),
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

/** Default component. Shared document page. */
function SharedDocumentPage() {
  const { shareId } = Route.useParams()
  return <SharedDocument shareId={shareId} />
}

/******************************************************************************
                              Export
******************************************************************************/

export default SharedDocumentPage
