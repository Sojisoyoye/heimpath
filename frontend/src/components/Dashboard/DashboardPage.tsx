/**
 * Dashboard: "Your properties"
 * Every flat the user checked, as a table on desktop and stacked rows on
 * mobile, one primary action ("Check a new flat") and the buying plan below
 * (docs/product/in-app-ux-redesign.md §4.6, mockups/dashboard.html).
 */

import { Link } from "@tanstack/react-router"

import { hasPaidAccess } from "@/common/constants/passes"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useUserPropertyEvaluations } from "@/hooks/queries/useCalculatorQueries"
import useAuth from "@/hooks/useAuth"
import type { DashboardOverview } from "@/models/dashboard"
import { BuyingPlanRow } from "./BuyingPlanRow"
import { PropertiesTable } from "./PropertiesTable"
import { PropertyList } from "./PropertyList"
import { checkedSentence } from "./propertyRow"
import { useRefetchOnTierChange } from "./useRefetchOnTierChange"

interface IProps {
  overview: DashboardOverview | undefined
}

/******************************************************************************
                              Constants
******************************************************************************/

const H1 =
  "text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] md:text-[32px]"

/******************************************************************************
                              Components
******************************************************************************/

/** The one primary action of the screen. */
function CheckFlatButton() {
  return (
    <Button
      asChild
      size="lg"
      className="h-12 w-full px-4 text-[15px] md:h-10 md:w-auto md:text-sm"
      data-primary-cta
    >
      <Link to="/evaluate">Check a new flat</Link>
    </Button>
  )
}

/** Title, subline and the primary action. */
function PageHead(props: Readonly<{ title: string; subtitle: string }>) {
  return (
    <div className="mb-5 flex flex-col gap-4 md:mb-8 md:flex-row md:items-end md:justify-between md:gap-6">
      <div>
        <h1 className={H1}>{props.title}</h1>
        <p
          className="mt-1.5 text-muted-foreground"
          data-testid="dashboard-subtitle"
        >
          {props.subtitle}
        </p>
      </div>
      <CheckFlatButton />
    </div>
  )
}

/** Skeleton rows in the shape of the table. */
function PropertiesSkeleton() {
  return (
    <div aria-hidden="true" className="border-t">
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex items-center gap-6 border-b py-5">
          <Skeleton className="h-10 flex-1" />
          <Skeleton className="hidden h-5 w-24 md:block" />
          <Skeleton className="hidden h-5 w-24 md:block" />
          <Skeleton className="h-5 w-20" />
        </div>
      ))}
    </div>
  )
}

/** Default component. "Your properties" page. */
function DashboardPage(props: Readonly<IProps>) {
  const { overview } = props
  const { user } = useAuth()
  const { data, isLoading, isError, refetch } = useUserPropertyEvaluations()
  useRefetchOnTierChange(user?.subscription_tier)
  const evaluations = data?.data ?? []
  // Journeys are a pass feature: without paid access the plan row leads to
  // the pass instead of the plan (#312).
  const journeyLocked = !hasPaidAccess(user)
  const journey = overview?.hasJourney ? overview.journey : null

  if (isLoading) {
    return (
      <div>
        <PageHead title="Your properties" subtitle="Loading your flats…" />
        <PropertiesSkeleton />
      </div>
    )
  }

  if (isError) {
    return (
      <div data-testid="dashboard-error">
        <PageHead
          title="Your properties"
          subtitle="Your flats didn't load. Check your connection and try again."
        />
        <Button variant="outline" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    )
  }

  if (evaluations.length === 0) {
    return (
      <div data-testid="dashboard-empty">
        <PageHead
          title="Check your first flat"
          subtitle="Paste a listing or type in the price and rent. You'll see the monthly cost, cash you need and what to ask the agent."
        />
        {journey && <BuyingPlanRow journey={journey} locked={journeyLocked} />}
      </div>
    )
  }

  return (
    <div>
      <PageHead
        title="Your properties"
        subtitle={checkedSentence(evaluations)}
      />
      <PropertiesTable evaluations={evaluations} />
      <PropertyList evaluations={evaluations} />
      {journey && <BuyingPlanRow journey={journey} locked={journeyLocked} />}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default DashboardPage
