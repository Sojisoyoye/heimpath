/**
 * Portfolio Overview Page
 * Manage rental properties and track financial performance
 */

import { createFileRoute } from "@tanstack/react-router"
import { requireFeature } from "@/common/utils/featureGuard"
import { PortfolioPage } from "@/components/Portfolio"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/portfolio/")({
  component: PortfolioOverviewPage,
  beforeLoad: requireFeature("portfolio"),
  head: () => ({
    meta: [{ title: "Portfolio - HeimPath" }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Portfolio overview page. */
function PortfolioOverviewPage() {
  return <PortfolioPage />
}

/******************************************************************************
                              Export
******************************************************************************/

export default PortfolioOverviewPage
