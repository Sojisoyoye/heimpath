/**
 * Shared Ownership Comparison Page
 * Public read-only view of a shared GmbH vs. private ownership comparison —
 * no auth required. The calculator is behind the advanced-calculators flag,
 * so its shared results are hidden too while the flag is off.
 */

import { createFileRoute } from "@tanstack/react-router"

import { FEATURES } from "@/common/constants/features"
import { sharedResultHead } from "@/components/Calculators/Shared"
import {
  SharedOwnershipContent,
  SharedOwnershipUnavailable,
} from "@/components/Calculators/Shared/Ownership"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/shared/ownership/$shareId")({
  component: SharedOwnershipPage,
  head: ({ params }) =>
    sharedResultHead({
      title: i18next.t("calculators:sharedPages.ownership.title"),
      description: i18next.t("calculators:sharedPages.ownership.description"),
      image: FEATURES.advancedCalculators
        ? {
            kind: "ownership",
            shareId: params.shareId,
            alt: i18next.t("calculators:sharedPages.ownership.imageAlt"),
          }
        : undefined,
    }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Shared ownership comparison page. */
function SharedOwnershipPage() {
  const { shareId } = Route.useParams()
  if (!FEATURES.advancedCalculators) return <SharedOwnershipUnavailable />
  return <SharedOwnershipContent shareId={shareId} />
}

/******************************************************************************
                              Export
******************************************************************************/

export default SharedOwnershipPage
