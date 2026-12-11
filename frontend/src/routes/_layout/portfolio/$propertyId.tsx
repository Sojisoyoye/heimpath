/**
 * Property Detail Page
 * Displays full property info with transactions
 */

import { createFileRoute } from "@tanstack/react-router"
import { requireFeature } from "@/common/utils/featureGuard"
import { PropertyDetailPage } from "@/components/Portfolio"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/portfolio/$propertyId")({
  component: PropertyDetailRoute,
  beforeLoad: requireFeature("portfolio"),
  head: () => ({
    meta: [{ title: i18next.t("portfolio:meta.propertyTitle") }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Property detail page. */
function PropertyDetailRoute() {
  const { propertyId } = Route.useParams()
  return <PropertyDetailPage propertyId={propertyId} />
}

/******************************************************************************
                              Export
******************************************************************************/

export default PropertyDetailRoute
