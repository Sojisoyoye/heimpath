import { createFileRoute } from "@tanstack/react-router"
import { useState } from "react"

import DashboardPage from "@/components/Dashboard/DashboardPage"
import { OnboardingWizard } from "@/components/Onboarding"
import { useDashboardOverview } from "@/hooks/queries/useDashboardQueries"
import useAuth from "@/hooks/useAuth"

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

/** Default component. "Your properties", plus onboarding for new users. */
function Dashboard() {
  const { user: currentUser } = useAuth()
  const { data } = useDashboardOverview()

  // Only greet users who haven't started yet — not after they already
  // created a journey or evaluated a property.
  const hasStarted =
    !!data && (data.hasJourney || data.totalPropertyEvaluations > 0)
  const showWizard =
    currentUser?.onboarding_completed === false && !!data && !hasStarted
  const [wizardDismissed, setWizardDismissed] = useState(false)

  return (
    <>
      {showWizard && !wizardDismissed && (
        <OnboardingWizard open onComplete={() => setWizardDismissed(true)} />
      )}
      <DashboardPage overview={data} />
    </>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default Dashboard
