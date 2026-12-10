import { createFileRoute } from "@tanstack/react-router"

import DashboardPage from "@/components/Dashboard/DashboardPage"
import { useDashboardOverview } from "@/hooks/queries/useDashboardQueries"

export const Route = createFileRoute("/_layout/dashboard")({
  component: Dashboard,
  staticData: { shellWidth: "narrow" },
  head: () => ({
    meta: [
      {
        title: "Your properties - HeimPath",
      },
    ],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. "Your properties". New users land on the empty state,
 * whose one action is their first evaluation — that is the onboarding. */
function Dashboard() {
  const { data } = useDashboardOverview()

  return <DashboardPage overview={data} />
}

/******************************************************************************
                              Export
******************************************************************************/

export default Dashboard
