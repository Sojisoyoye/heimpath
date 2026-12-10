/**
 * Dashboard Page Component
 * Centralized overview of user's journey, recent activity, and quick actions
 */

import { Link } from "@tanstack/react-router"
import {
  ArrowRight,
  BookOpen,
  Building2,
  Calculator,
  FileText,
  LayoutDashboard,
  MapIcon,
  Plus,
  TrendingUp,
  Upload,
} from "lucide-react"

import { JOURNEY_PHASES, PHASE_COLORS } from "@/common/constants"
import { FEATURES } from "@/common/constants/features"
import { hasPaidAccess } from "@/common/constants/passes"
import { cn, formatEur } from "@/common/utils"
import BudgetGaugeCard from "@/components/Dashboard/BudgetGaugeCard"
import DaysToTargetCard from "@/components/Dashboard/DaysToTargetCard"
import JourneyRingChart from "@/components/Dashboard/JourneyRingChart"
import {
  GettingStartedChecklist,
  getCompletedItems,
} from "@/components/Onboarding"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useUserPropertyEvaluations } from "@/hooks/queries/useCalculatorQueries"
import useAuth from "@/hooks/useAuth"
import type {
  BookmarkedLawSummary,
  DashboardOverview,
  JourneyOverview,
  SavedCalculationSummary,
  SavedDocumentSummary,
} from "@/models/dashboard"

interface IProps {
  data: DashboardOverview | undefined
  isLoading: boolean
  userName: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const PHASE_LABELS: Record<string, string> = Object.fromEntries(
  JOURNEY_PHASES.map((p) => [p.key, p.label]),
)

const CALC_TYPE_LABELS: Record<string, string> = {
  hidden_costs: "Hidden Costs",
  roi: "ROI Analysis",
  financing: "Financing",
}

const CALC_TYPE_TAB: Record<string, string> = {
  hidden_costs: "costs",
  roi: "roi",
  financing: "financing",
}

/** Show Getting Started at the top when fewer than this many steps are done. */
const NEW_USER_THRESHOLD = 3

/******************************************************************************
                              Components
******************************************************************************/

/** Dashboard header with greeting. */
function DashboardHeader(props: { userName: string }) {
  return (
    <div className="mb-8">
      <h1 className="text-2xl font-bold tracking-tight">
        Welcome back, {props.userName}
      </h1>
      <p className="text-muted-foreground">
        Evaluate properties you find and track your buying journey.
      </p>
    </div>
  )
}

/** Journey progress card for active journey. */
function JourneyOverviewCard(props: {
  journey: JourneyOverview
  locked?: boolean
}) {
  const { journey, locked } = props

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <CardTitle className="truncate">{journey.title}</CardTitle>
            <CardDescription>
              Step {journey.currentStepNumber} of {journey.totalSteps}
              {journey.estimatedDaysRemaining != null && (
                <span className="ml-2">
                  &middot; typically ~{journey.estimatedDaysRemaining} days left
                </span>
              )}
            </CardDescription>
          </div>
          <Badge
            variant="secondary"
            className={cn("shrink-0", PHASE_COLORS[journey.currentPhase])}
          >
            {PHASE_LABELS[journey.currentPhase] ?? journey.currentPhase}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <JourneyRingChart
          phases={journey.phases}
          overallPercentage={journey.progressPercentage}
          startedAt={journey.startedAt}
          totalEstimatedDays={journey.totalEstimatedDays}
        />

        {journey.nextStepTitle && (
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <p className="text-sm text-muted-foreground">Next step</p>
              <p className="text-sm font-medium">{journey.nextStepTitle}</p>
            </div>
            <Button size="sm" asChild>
              {locked ? (
                <Link to="/settings" search={{ tab: "plan" }}>
                  Continue with the HeimPath Pass
                  <ArrowRight className="ml-1 h-3.5 w-3.5" />
                </Link>
              ) : (
                <Link
                  to="/journeys/$journeyId"
                  params={{ journeyId: journey.id }}
                  search={{ phase: undefined }}
                >
                  Open next step
                  <ArrowRight className="ml-1 h-3.5 w-3.5" />
                </Link>
              )}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

/** CTA card when user has no journey yet. */
function EmptyJourneyCard(props: { locked?: boolean }) {
  return (
    <Card className="border-dashed">
      <CardContent className="flex flex-col items-center justify-center py-10 text-center">
        <MapIcon className="mb-4 h-12 w-12 text-muted-foreground" />
        <h3 className="text-lg font-semibold">Start Your Property Journey</h3>
        <p className="mb-6 max-w-sm text-sm text-muted-foreground">
          Get a personalized step-by-step guide to buying property in Germany,
          tailored to your situation.
        </p>
        <Button asChild>
          {props.locked ? (
            <Link to="/settings" search={{ tab: "plan" }}>
              <Plus className="mr-2 h-4 w-4" />
              Start with the HeimPath Pass
            </Link>
          ) : (
            <Link to="/journeys/new">
              <Plus className="mr-2 h-4 w-4" />
              Create my buying plan
            </Link>
          )}
        </Button>
      </CardContent>
    </Card>
  )
}

/** Max saved properties listed on the dashboard. */
const MAX_PROPERTIES_SHOWN = 5

/** Saved property evaluations — the MVP's home base. */
function MyPropertiesCard() {
  const { data, isLoading } = useUserPropertyEvaluations()
  const evaluations = data?.data ?? []

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-teal-600" />
              My Properties
            </CardTitle>
            <CardDescription>
              Found a flat? Check its cashflow, costs and red flags before you
              commit.
            </CardDescription>
          </div>
          {evaluations.length > 0 && (
            <Button size="sm" asChild className="shrink-0">
              <Link to="/evaluate">
                <Plus className="mr-1 h-4 w-4" />
                Add property
              </Link>
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : evaluations.length === 0 ? (
          <div className="flex flex-col items-center rounded-lg border border-dashed py-8 text-center">
            <p className="mb-4 max-w-sm text-sm text-muted-foreground">
              Paste in the numbers from a listing and see your monthly cashflow,
              total cash needed and rental yield in seconds.
            </p>
            <Button asChild>
              <Link to="/evaluate">
                <Plus className="mr-2 h-4 w-4" />
                Evaluate your first property
              </Link>
            </Button>
          </div>
        ) : (
          <ul className="divide-y" data-testid="my-properties-list">
            {evaluations.slice(0, MAX_PROPERTIES_SHOWN).map((ev) => (
              <li key={ev.id}>
                <Link
                  to="/evaluate"
                  className="flex items-center justify-between gap-3 rounded-md px-1 py-2.5 hover:bg-muted"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {ev.name || `Property · ${formatEur(ev.purchasePrice)}`}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatEur(ev.purchasePrice)} &middot;{" "}
                      {ev.grossRentalYield.toFixed(1)}% gross yield &middot;{" "}
                      {formatRelativeTime(ev.createdAt)}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "shrink-0 tabular-nums",
                      ev.isPositiveCashflow
                        ? "border-emerald-300 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400"
                        : "border-red-300 text-red-700 dark:border-red-900 dark:text-red-400",
                    )}
                  >
                    {formatEur(ev.cashflowAfterTax)}/mo
                  </Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

/** Portfolio CTA card for users who have started a journey. */
function PortfolioCta() {
  return (
    <Card className="border-teal-200 bg-teal-50/50 dark:border-teal-900 dark:bg-teal-950/20">
      <CardContent className="flex items-center gap-4 p-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-100 dark:bg-teal-900/50">
          <LayoutDashboard className="h-5 w-5 text-teal-600 dark:text-teal-400" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold">Portfolio</h3>
          <p className="text-xs text-muted-foreground">
            Track properties, income, and performance
          </p>
        </div>
        <Button size="sm" variant="outline" asChild>
          <Link to="/portfolio">
            View
            <ArrowRight className="ml-1 h-3.5 w-3.5" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  )
}

/** Quick action buttons grid. */
function QuickActions(props: { journeyId?: string; locked?: boolean }) {
  const allActions = [
    {
      label: "Evaluate Property",
      icon: TrendingUp,
      to: "/evaluate" as const,
      color: "text-teal-600",
      enabled: true,
    },
    {
      label: "Upload Document",
      icon: Upload,
      to: "/documents" as const,
      color: "text-purple-600",
      enabled: FEATURES.documents,
    },
    {
      label: "Calculate Costs",
      icon: Calculator,
      to: "/calculators" as const,
      color: "text-orange-600",
      enabled: true,
    },
    {
      label: "Browse Laws",
      icon: BookOpen,
      to: "/laws" as const,
      color: "text-indigo-600",
      enabled: true,
    },
    {
      label: "View Portfolio",
      icon: Building2,
      to: "/portfolio" as const,
      color: "text-teal-600",
      enabled: FEATURES.portfolio,
    },
  ]
  const actions = allActions.filter((action) => action.enabled)

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Quick Actions</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2">
        {actions.map((action) => (
          <Button
            key={action.label}
            variant="ghost"
            className="justify-start gap-3"
            asChild
          >
            <Link to={action.to}>
              <action.icon className={cn("h-4 w-4", action.color)} />
              {action.label}
            </Link>
          </Button>
        ))}
        {props.journeyId && (
          <Button variant="ghost" className="justify-start gap-3" asChild>
            {props.locked ? (
              <Link to="/settings" search={{ tab: "plan" }}>
                <MapIcon className="h-4 w-4 text-blue-600" />
                Continue Journey with the HeimPath Pass
              </Link>
            ) : (
              <Link
                to="/journeys/$journeyId"
                params={{ journeyId: props.journeyId }}
                search={{ phase: undefined }}
              >
                <MapIcon className="h-4 w-4 text-blue-600" />
                Continue Journey
              </Link>
            )}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}

/** Lists of recent saved items (documents, calculations, bookmarks). */
function SavedItemsSection(props: {
  documents: SavedDocumentSummary[]
  calculations: SavedCalculationSummary[]
  bookmarks: BookmarkedLawSummary[]
  docsThisMonth: number
  calcsTotal: number
  bookmarksTotal: number
}) {
  const {
    documents,
    calculations,
    bookmarks,
    docsThisMonth,
    calcsTotal,
    bookmarksTotal,
  } = props

  return (
    <div
      className={cn(
        "grid gap-4",
        FEATURES.documents ? "md:grid-cols-3" : "md:grid-cols-2",
      )}
    >
      {/* Recent Documents */}
      {FEATURES.documents && (
        <Card className="min-h-[180px] transition-shadow hover:shadow-md">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-purple-600" />
                <CardTitle className="text-base">Documents</CardTitle>
                {docsThisMonth > 0 && (
                  <Badge variant="secondary" className="text-xs">
                    {docsThisMonth}
                  </Badge>
                )}
              </div>
              <Button variant="link" size="sm" className="h-auto p-0" asChild>
                <Link to="/documents">View all</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {documents.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No documents uploaded yet.
              </p>
            ) : (
              <ul className="space-y-1">
                {documents.map((doc) => (
                  <li key={doc.id}>
                    <Link
                      to="/documents/$documentId"
                      params={{ documentId: doc.id }}
                      className="flex items-center gap-2 rounded-md px-1 py-1 text-sm hover:bg-muted"
                    >
                      <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      <div className="min-w-0 flex-1">
                        <span className="block truncate">
                          {doc.originalFilename}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {formatRelativeTime(doc.createdAt)}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {/* Recent Calculations */}
      <Card className="min-h-[180px] transition-shadow hover:shadow-md">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-orange-600" />
              <CardTitle className="text-base">Calculations</CardTitle>
              {calcsTotal > 0 && (
                <Badge variant="secondary" className="text-xs">
                  {calcsTotal}
                </Badge>
              )}
            </div>
            <Button variant="link" size="sm" className="h-auto p-0" asChild>
              <Link to="/calculators">View all</Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {calculations.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No calculations saved yet.
            </p>
          ) : (
            <ul className="space-y-1">
              {calculations.map((calc) => {
                const tab = CALC_TYPE_TAB[calc.calculatorType] ?? "costs"
                return (
                  <li key={calc.id}>
                    <Link
                      to="/calculators"
                      search={{ tab }}
                      className="flex items-center justify-between rounded-md px-1 py-1 text-sm hover:bg-muted"
                    >
                      <span className="truncate">
                        {calc.name ?? CALC_TYPE_LABELS[calc.calculatorType]}
                      </span>
                      <Badge
                        variant="outline"
                        className="ml-2 shrink-0 text-xs"
                      >
                        {calc.headlineValue}
                      </Badge>
                    </Link>
                    <span className="px-1 text-xs text-muted-foreground">
                      {formatRelativeTime(calc.createdAt)}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Bookmarked Laws */}
      <Card className="min-h-[180px] transition-shadow hover:shadow-md">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-indigo-600" />
              <CardTitle className="text-base">Bookmarked Laws</CardTitle>
              {bookmarksTotal > 0 && (
                <Badge variant="secondary" className="text-xs">
                  {bookmarksTotal}
                </Badge>
              )}
            </div>
            <Button variant="link" size="sm" className="h-auto p-0" asChild>
              <Link to="/laws">View all</Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {bookmarks.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No laws bookmarked yet.
            </p>
          ) : (
            <ul className="space-y-1">
              {bookmarks.map((law) => (
                <li key={law.id}>
                  <Link
                    to="/laws/$lawId"
                    params={{ lawId: law.id }}
                    className="block rounded-md px-1 py-1 text-sm hover:bg-muted"
                  >
                    <span className="font-medium">{law.citation}</span>
                    <span className="ml-1 truncate text-muted-foreground">
                      {law.titleEn}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {formatRelativeTime(law.bookmarkedAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

/** Loading skeleton for the dashboard. */
function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div>
        <Skeleton className="mb-2 h-8 w-64" />
        <Skeleton className="h-5 w-full max-w-96" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Skeleton className="h-64 w-full rounded-xl" />
          <div className="grid gap-4 md:grid-cols-3">
            <Skeleton className="h-40 rounded-xl" />
            <Skeleton className="h-40 rounded-xl" />
            <Skeleton className="h-40 rounded-xl" />
          </div>
        </div>
        <div className="space-y-6">
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
      </div>
    </div>
  )
}

/** Default component. Main dashboard layout. */
function DashboardPage(props: Readonly<IProps>) {
  const { data, isLoading, userName } = props
  const { user } = useAuth()
  // Journeys are a pass feature: without paid access their links go to the
  // plan tab instead of a paywall page (#312).
  const journeyLocked = !hasPaidAccess(user)

  if (isLoading || !data) {
    return <DashboardSkeleton />
  }

  const isNewUser = getCompletedItems(data).size < NEW_USER_THRESHOLD
  const isRentalJourney = data.journey?.journeyType === "rental"

  return (
    <div className="space-y-6">
      <DashboardHeader userName={userName} />

      {/* Promote Getting Started for new users — full width above the grid */}
      {isNewUser && <GettingStartedChecklist data={data} />}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left column: 2/3 width */}
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <MyPropertiesCard />

          {data.hasJourney && data.journey ? (
            <>
              <JourneyOverviewCard
                journey={data.journey}
                locked={journeyLocked}
              />
              <div
                className={cn(
                  "grid gap-4",
                  !isRentalJourney && "sm:grid-cols-2",
                )}
              >
                {!isRentalJourney && (
                  <BudgetGaugeCard
                    budgetEuros={data.journey.budgetEuros}
                    estimatedTotalCost={data.journey.estimatedTotalCost}
                  />
                )}
                <DaysToTargetCard
                  daysToTarget={data.journey.daysToTarget}
                  targetPurchaseDate={data.journey.targetPurchaseDate}
                  journeyId={data.journey.id}
                  isRental={isRentalJourney}
                  locked={journeyLocked}
                />
              </div>
            </>
          ) : (
            <EmptyJourneyCard locked={journeyLocked} />
          )}

          {data.hasJourney && FEATURES.portfolio && <PortfolioCta />}

          <SavedItemsSection
            documents={data.recentDocuments}
            calculations={data.recentCalculations}
            bookmarks={data.bookmarkedLaws}
            docsThisMonth={data.documentsTranslatedThisMonth}
            calcsTotal={data.totalCalculations}
            bookmarksTotal={data.totalBookmarks}
          />
        </div>

        {/* Right column: 1/3 width */}
        <div className="space-y-6">
          {/* Show Getting Started in sidebar for returning users */}
          {!isNewUser && <GettingStartedChecklist data={data} />}
          <QuickActions journeyId={data.journey?.id} locked={journeyLocked} />
        </div>
      </div>
    </div>
  )
}

/******************************************************************************
                              Functions
******************************************************************************/

/** Format a timestamp string into a relative time label. */
function formatRelativeTime(timestamp: string): string {
  const now = Date.now()
  const then = new Date(timestamp).getTime()
  const diffMs = now - then

  const minutes = Math.floor(diffMs / 60_000)
  if (minutes < 1) return "Just now"
  if (minutes < 60) return `${minutes}m ago`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`

  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`

  return new Date(timestamp).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  })
}

/******************************************************************************
                              Export
******************************************************************************/

export default DashboardPage
