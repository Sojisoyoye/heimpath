/**
 * Property Evaluation Calculator Component
 * Full-page calculator for investment property analysis
 */

import { Link, useRouterState } from "@tanstack/react-router"
import {
  ArrowLeft,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  Save,
  Share2,
  Trash2,
} from "lucide-react"
import { useCallback, useEffect, useState } from "react"
import { ApiError } from "@/client"
import { GERMAN_STATES } from "@/common/constants"
import {
  ANALYTICS_CALCULATORS,
  ANALYTICS_EVENTS,
} from "@/common/constants/analyticsEvents"
import { EVALUATION_DEFAULTS } from "@/common/constants/propertyEvaluation"
import { cn, formatEur } from "@/common/utils"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useCustomToast } from "@/hooks"
import {
  useDeletePropertyEvaluation,
  useSavePropertyEvaluation,
} from "@/hooks/mutations/useCalculatorMutations"
import { useUserPropertyEvaluations } from "@/hooks/queries/useCalculatorQueries"
import useTrackOnFirstChange from "@/hooks/useTrackOnFirstChange"
import { track } from "@/lib/analytics"
import type {
  ListingExtraction,
  PropertyEvaluationSummary,
} from "@/models/propertyEvaluation"
import { CalculatorService } from "@/services/CalculatorService"
import { handleError } from "@/utils"
import { applyListingToState } from "./applyListing"
import {
  AfaCard,
  AnnualCashflowTable,
  EvaluationSection,
  ExposeRequestCard,
  FinancingSection,
  ImportListingDialog,
  OperatingCostsSection,
  PropertyInfoSection,
  RedFlagsCard,
  RentSection,
} from "./sections"
import type {
  FinancingInputs,
  OperatingCostsInputs,
  PropertyEvaluationCalculatorProps,
  PropertyEvaluationState,
  PropertyInfoInputs,
  RentInputs,
} from "./types"
import { usePropertyEvaluation } from "./usePropertyEvaluation"

/******************************************************************************
                              Constants
******************************************************************************/

const STORAGE_KEY_PREFIX = "property-evaluation-"

/******************************************************************************
                              Functions
******************************************************************************/

/** Get transfer tax rate for a German state. */
function getTransferTaxRate(stateCode?: string): number {
  if (!stateCode) return 5.0
  const state = GERMAN_STATES.find((s) => s.code === stateCode)
  return state?.transferTaxRate || 5.0
}

/** Create initial state with defaults. */
function createInitialState(
  initialStateCode?: string,
  initialBudget?: number,
  initialSquareMeters?: number,
  initialMonthlyRent?: number,
): PropertyEvaluationState {
  const transferTax = getTransferTaxRate(initialStateCode)
  const squareMeters =
    initialSquareMeters && initialSquareMeters > 0 ? initialSquareMeters : 0
  const rentPerSqm =
    initialMonthlyRent && initialMonthlyRent > 0 && squareMeters > 0
      ? initialMonthlyRent / squareMeters
      : EVALUATION_DEFAULTS.RENT_PER_SQM

  return {
    propertyInfo: {
      address: "",
      stateCode: initialStateCode,
      squareMeters,
      purchasePrice: initialBudget && initialBudget > 0 ? initialBudget : 0,
      brokerFeePercent: EVALUATION_DEFAULTS.BROKER_FEE_PERCENT,
      notaryFeePercent: EVALUATION_DEFAULTS.NOTARY_FEE_PERCENT,
      landRegistryFeePercent: EVALUATION_DEFAULTS.LAND_REGISTRY_FEE_PERCENT,
      transferTaxPercent: transferTax,
    },
    rent: {
      rentPerSqm,
      parkingRent: EVALUATION_DEFAULTS.PARKING_RENT,
      depreciationRatePercent: EVALUATION_DEFAULTS.DEPRECIATION_RATE_PERCENT,
      buildingSharePercent: EVALUATION_DEFAULTS.BUILDING_SHARE_PERCENT,
      costIncreasePercent: EVALUATION_DEFAULTS.COST_INCREASE_PERCENT,
      rentIncreasePercent: EVALUATION_DEFAULTS.RENT_INCREASE_PERCENT,
      valueIncreasePercent: EVALUATION_DEFAULTS.VALUE_INCREASE_PERCENT,
      equityInterestPercent: EVALUATION_DEFAULTS.EQUITY_INTEREST_PERCENT,
      marginalTaxRatePercent: EVALUATION_DEFAULTS.MARGINAL_TAX_RATE_PERCENT,
      personalTaxableIncome: EVALUATION_DEFAULTS.PERSONAL_TAXABLE_INCOME,
      renovationYear: EVALUATION_DEFAULTS.RENOVATION_YEAR,
      renovationCost: EVALUATION_DEFAULTS.RENOVATION_COST,
      startYear: EVALUATION_DEFAULTS.START_YEAR,
      analysisYears: EVALUATION_DEFAULTS.ANALYSIS_YEARS,
    },
    operatingCosts: {
      hausgeldAllocable: EVALUATION_DEFAULTS.HAUSGELD_ALLOCABLE,
      propertyTaxMonthly: EVALUATION_DEFAULTS.PROPERTY_TAX_MONTHLY,
      hausgeldNonAllocable: EVALUATION_DEFAULTS.HAUSGELD_NON_ALLOCABLE,
      reservesPortion: EVALUATION_DEFAULTS.RESERVES_PORTION,
    },
    financing: {
      loanPercent: EVALUATION_DEFAULTS.LOAN_PERCENT,
      interestRatePercent: EVALUATION_DEFAULTS.INTEREST_RATE_PERCENT,
      repaymentRatePercent: EVALUATION_DEFAULTS.REPAYMENT_RATE_PERCENT,
      includeAcquisitionCosts: EVALUATION_DEFAULTS.INCLUDE_ACQUISITION_COSTS,
    },
  }
}

/** Load state from localStorage. */
function loadFromStorage(
  journeyId?: string,
  initialStateCode?: string,
  initialBudget?: number,
  initialSquareMeters?: number,
  initialMonthlyRent?: number,
): PropertyEvaluationState {
  const storageKey = STORAGE_KEY_PREFIX + (journeyId || "standalone")

  const defaults = createInitialState(
    initialStateCode,
    initialBudget,
    initialSquareMeters,
    initialMonthlyRent,
  )

  // Fresh prefill values (e.g. from the landing page) should win over
  // whatever was previously saved for this browser — otherwise a returning
  // user's stale stored numbers silently override what they just entered.
  const hasFreshPrefill = Boolean(
    (initialBudget && initialBudget > 0) ||
      (initialSquareMeters && initialSquareMeters > 0) ||
      (initialMonthlyRent && initialMonthlyRent > 0),
  )
  if (hasFreshPrefill) return defaults

  try {
    const stored = localStorage.getItem(storageKey)
    if (stored) {
      const parsed = JSON.parse(stored)
      // Validate new structure by checking for a key unique to the new format
      if (
        parsed?.operatingCosts &&
        "hausgeldAllocable" in parsed.operatingCosts &&
        parsed?.rent &&
        !("allocableCostsPerSqm" in parsed.rent)
      ) {
        // Merge defaults for any missing new fields (backward compat)
        return {
          ...defaults,
          ...parsed,
          rent: { ...defaults.rent, ...parsed.rent },
          propertyInfo: { ...defaults.propertyInfo, ...parsed.propertyInfo },
          operatingCosts: {
            ...defaults.operatingCosts,
            ...parsed.operatingCosts,
          },
          financing: { ...defaults.financing, ...parsed.financing },
        } as PropertyEvaluationState
      }
      // Old format detected: discard and use fresh defaults
      localStorage.removeItem(storageKey)
    }
  } catch {
    // Ignore parse errors
  }

  return defaults
}

/** Save state to localStorage. */
function saveToStorage(
  journeyId: string,
  state: PropertyEvaluationState,
): void {
  try {
    localStorage.setItem(STORAGE_KEY_PREFIX + journeyId, JSON.stringify(state))
  } catch {
    // Ignore storage errors
  }
}

/******************************************************************************
                              Components
******************************************************************************/

/** Saved evaluations list. */
function SavedEvaluations(props: {
  evaluations: PropertyEvaluationSummary[]
  onDelete: (id: string) => void
  onLoad: (id: string) => void
  onCopyShare: (shareId: string) => void
  loadingId: string | null
}) {
  const { evaluations, onDelete, onLoad, onCopyShare, loadingId } = props

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Saved Evaluations</CardTitle>
        <CardDescription>
          Click an evaluation to load it into the calculator
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {evaluations.map((ev) => {
            const isLoading = loadingId === ev.id
            return (
              <div
                key={ev.id}
                className="flex w-full items-center justify-between gap-2 rounded-lg border p-3 transition-colors hover:bg-accent"
              >
                <button
                  type="button"
                  className="min-w-0 flex-1 cursor-pointer text-left"
                  disabled={!!loadingId}
                  onClick={() => onLoad(ev.id)}
                >
                  <p className="truncate font-medium text-sm">
                    {ev.name || "Unnamed evaluation"}
                  </p>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span>{formatEur(ev.purchasePrice)}</span>
                    <span
                      className={
                        ev.isPositiveCashflow
                          ? "text-green-600"
                          : "text-red-600"
                      }
                    >
                      {formatEur(ev.cashflowAfterTax)}/mo
                    </span>
                    <span>{ev.grossRentalYield.toFixed(1)}% yield</span>
                  </div>
                </button>
                {isLoading ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
                ) : (
                  <div className="flex shrink-0">
                    {ev.shareId && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground"
                        onClick={() => onCopyShare(ev.shareId as string)}
                        title="Copy share link"
                        aria-label="Copy share link"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      onClick={() => onDelete(ev.id)}
                      aria-label="Delete evaluation"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}

interface ImportSummary {
  filled: string[]
  estimatedHausgeldSplit: boolean
  extraction: ListingExtraction
}

/** What the import filled in, plus listing facts worth checking. */
function ImportSummaryNote(props: {
  summary: ImportSummary
  onDismiss: () => void
}) {
  const { summary, onDismiss } = props
  const { extraction: x } = summary
  const facts = [
    x.isLeasehold &&
      "Erbbaurecht (leasehold land) — check ground rent and remaining term",
    x.energyClass && `Energy class ${x.energyClass}`,
    x.yearBuilt && `Built ${x.yearBuilt}`,
    x.isRented && "Currently rented — ask for the lease",
    ...x.notes,
  ].filter(Boolean) as string[]

  return (
    <div
      className="rounded-lg border border-teal-200 bg-teal-50 p-4 text-sm text-teal-950 dark:border-teal-900/60 dark:bg-teal-950/30 dark:text-teal-50"
      data-testid="import-summary"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="font-medium">
            {summary.filled.length > 0
              ? `Filled from the listing: ${summary.filled.join(", ")}. Please check these values.`
              : "The listing didn't state any numbers we could use."}
          </p>
          {summary.estimatedHausgeldSplit && (
            <p className="text-xs">
              The listing only gave total Hausgeld, so we assumed 60% is
              allocable to a tenant. Adjust it once you have the
              Hausgeldabrechnung.
            </p>
          )}
          {facts.length > 0 && (
            <ul className="list-disc pl-5 text-xs">
              {facts.map((fact) => (
                <li key={fact}>{fact}</li>
              ))}
            </ul>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="shrink-0"
          onClick={onDismiss}
        >
          Dismiss
        </Button>
      </div>
    </div>
  )
}

/** Slim sticky bar on small screens showing the headline result. */
function MobileResultBar(props: {
  cashflowAfterTax: number
  redFlagCount: number
  isOwnerOccupier: boolean
}) {
  const { cashflowAfterTax, redFlagCount, isOwnerOccupier } = props
  const scrollToResults = () =>
    document
      .getElementById("evaluation-results")
      ?.scrollIntoView({ behavior: "smooth", block: "start" })

  return (
    <button
      type="button"
      onClick={scrollToResults}
      className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t bg-background/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-left shadow-[0_-4px_12px_rgba(0,0,0,0.08)] backdrop-blur lg:hidden"
      data-testid="mobile-result-bar"
    >
      <span className="text-sm text-muted-foreground">
        {isOwnerOccupier ? "Monthly cost" : "Cashflow after tax"}
      </span>
      <span className="flex items-center gap-3">
        <span
          className={cn(
            "text-base font-semibold tabular-nums",
            cashflowAfterTax >= 0
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-red-600 dark:text-red-400",
          )}
        >
          {formatEur(cashflowAfterTax)}/mo
        </span>
        {redFlagCount > 0 && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
            {redFlagCount} flag{redFlagCount === 1 ? "" : "s"}
          </span>
        )}
      </span>
    </button>
  )
}

/** Default component. Property evaluation calculator. */
function PropertyEvaluationCalculator(
  props: PropertyEvaluationCalculatorProps,
) {
  const {
    journeyId,
    journeyStepId,
    initialState,
    initialBudget,
    initialPurchasePrice,
    initialSquareMeters,
    initialMonthlyRent,
    propertyUse,
    className,
  } = props

  const isOwnerOccupier = propertyUse === "live_in"

  const [state, setState] = useState<PropertyEvaluationState>(() =>
    loadFromStorage(
      journeyId,
      initialState,
      initialPurchasePrice ?? initialBudget,
      initialSquareMeters,
      initialMonthlyRent,
    ),
  )
  const [saveName, setSaveName] = useState("")
  const [shareUrl, setShareUrl] = useState("")
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [limitReached, setLimitReached] = useState(false)
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null)
  const [listingRef, setListingRef] = useState({
    url: "",
    agentName: "",
    key: 0,
  })

  const effectiveState = isOwnerOccupier
    ? {
        ...state,
        rent: { ...state.rent, rentPerSqm: 0, parkingRent: 0 },
      }
    : state

  const { results, isLoading } = usePropertyEvaluation(effectiveState)
  // Analytics count user edits only: evaluation_started on /evaluate, and
  // calculator_used once a result is shown. Programmatic state changes
  // (reset, loading a saved evaluation, a listing import) go through
  // setStateUntracked so they never count.
  const isEvaluatePage = useRouterState({
    select: (s) =>
      s.location.pathname.replace(/\/+$/, "").toLowerCase() === "/evaluate",
  })
  const setStartedBaseline = useTrackOnFirstChange(
    state,
    isEvaluatePage,
    ANALYTICS_EVENTS.evaluationStarted,
  )
  const setUsedBaseline = useTrackOnFirstChange(
    state,
    !!results,
    ANALYTICS_EVENTS.calculatorUsed,
    { calculator: ANALYTICS_CALCULATORS.propertyEvaluation },
  )
  const setStateUntracked = (next: PropertyEvaluationState) => {
    setStartedBaseline(next)
    setUsedBaseline(next)
    setState(next)
  }

  const { showSuccessToast, showErrorToast } = useCustomToast()
  const saveEvaluation = useSavePropertyEvaluation()
  const deleteEvaluation = useDeletePropertyEvaluation()
  const { data: savedEvals } = useUserPropertyEvaluations()

  const storageKey = journeyId || "standalone"
  const saveLimit = savedEvals?.limit ?? null
  const savesRemaining = savedEvals?.remaining ?? null
  const isAtSaveLimit =
    limitReached || (savesRemaining !== null && savesRemaining <= 0)

  // Save to localStorage when state changes
  useEffect(() => {
    saveToStorage(storageKey, state)
  }, [storageKey, state])

  const updatePropertyInfo = useCallback(
    (updates: Partial<PropertyInfoInputs>) => {
      setState((prev) => ({
        ...prev,
        propertyInfo: { ...prev.propertyInfo, ...updates },
      }))
    },
    [],
  )

  const updateRent = useCallback((updates: Partial<RentInputs>) => {
    setState((prev) => ({
      ...prev,
      rent: { ...prev.rent, ...updates },
    }))
  }, [])

  const updateOperatingCosts = useCallback(
    (updates: Partial<OperatingCostsInputs>) => {
      setState((prev) => ({
        ...prev,
        operatingCosts: { ...prev.operatingCosts, ...updates },
      }))
    },
    [],
  )

  const updateFinancing = useCallback((updates: Partial<FinancingInputs>) => {
    setState((prev) => ({
      ...prev,
      financing: { ...prev.financing, ...updates },
    }))
  }, [])

  const handleReset = () => {
    const newState = createInitialState(
      initialState,
      initialBudget,
      initialSquareMeters,
      initialMonthlyRent,
    )
    setStateUntracked(newState)
    saveToStorage(storageKey, newState)
  }

  const handleExport = async () => {
    if (!results) return
    try {
      const { generateEvaluationPdf } = await import("./GenerateEvaluationPdf")
      generateEvaluationPdf(state, results, isOwnerOccupier)
    } catch {
      showErrorToast("Failed to generate PDF. Please try again.")
    }
  }

  const handleSave = () => {
    if (!results) return
    setShareUrl("")
    saveEvaluation.mutate(
      {
        name: saveName || undefined,
        journeyStepId: journeyStepId || undefined,
        inputs: state,
      },
      {
        onSuccess: (saved) => {
          setSaveName("")
          showSuccessToast("Property evaluation saved")
          track(ANALYTICS_EVENTS.evaluationSaved)
          if (saved.shareId) {
            setShareUrl(
              `${window.location.origin}/shared/evaluation/${saved.shareId}`,
            )
          }
        },
        onError: (err) => {
          if (err instanceof ApiError && err.status === 402) {
            setLimitReached(true)
            showErrorToast(
              "You've used your free saved properties. Upgrade or delete one to save more.",
            )
            return
          }
          handleError.call(showErrorToast, err as Error)
        },
      },
    )
  }

  const handleImported = (
    extraction: ListingExtraction,
    listingUrl: string,
  ) => {
    const applied = applyListingToState(state, extraction)
    setStateUntracked(applied.state)
    setImportSummary({
      filled: applied.filled,
      estimatedHausgeldSplit: applied.estimatedHausgeldSplit,
      extraction,
    })
    setListingRef((prev) => ({
      url: listingUrl || extraction.listingId || "",
      agentName: extraction.agentName ?? "",
      key: prev.key + 1,
    }))
    if (applied.filled.length > 0) {
      showSuccessToast(
        `Filled ${applied.filled.length} fields from the listing`,
      )
    } else {
      showErrorToast(
        "We couldn't find numbers in that listing — please fill the form by hand.",
      )
    }
  }

  const handleCopyShareUrl = () => {
    navigator.clipboard.writeText(shareUrl).then(
      () => showSuccessToast("Share link copied to clipboard"),
      () => showErrorToast("Failed to copy link"),
    )
  }

  const handleCopyShareId = (shareId: string) => {
    const url = `${window.location.origin}/shared/evaluation/${shareId}`
    navigator.clipboard.writeText(url).then(
      () => showSuccessToast("Share link copied to clipboard"),
      () => showErrorToast("Failed to copy link"),
    )
  }

  const handleDelete = (id: string) => {
    deleteEvaluation.mutate(id, {
      onSuccess: () => {
        setLimitReached(false)
        showSuccessToast("Evaluation deleted")
      },
    })
  }

  const handleLoad = async (id: string) => {
    setLoadingId(id)
    try {
      const evaluation = await CalculatorService.getPropertyEvaluation(id)
      setStateUntracked(evaluation.inputs)
      setSaveName(evaluation.name || "")
      window.scrollTo({ top: 0, behavior: "smooth" })
    } catch (err) {
      handleError.call(showErrorToast, err as Error)
    } finally {
      setLoadingId(null)
    }
  }

  // Compute total allocable costs for RentSection display
  const totalAllocableCosts =
    state.operatingCosts.hausgeldAllocable +
    state.operatingCosts.propertyTaxMonthly

  // Calculate total investment for financing section
  const totalIncidentalCostsPercent =
    state.propertyInfo.brokerFeePercent +
    state.propertyInfo.notaryFeePercent +
    state.propertyInfo.landRegistryFeePercent +
    state.propertyInfo.transferTaxPercent

  const totalInvestment =
    state.propertyInfo.purchasePrice * (1 + totalIncidentalCostsPercent / 100)

  return (
    <div className={cn("space-y-6 pb-16 lg:pb-0", className)}>
      {/* Header */}
      <div className="space-y-3 sm:space-y-0 sm:flex sm:items-start sm:gap-4">
        <div className="flex items-start gap-3 sm:flex-1 min-w-0">
          {journeyId && (
            <Button variant="ghost" size="icon" className="shrink-0" asChild>
              <Link
                to="/journeys/$journeyId"
                params={{ journeyId }}
                search={{ phase: undefined }}
              >
                <ArrowLeft className="h-5 w-5" />
              </Link>
            </Button>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-xl sm:text-2xl font-bold">
              Property Evaluation Calculator
            </h1>
            <p className="text-sm text-muted-foreground">
              {isOwnerOccupier
                ? "Analyze your monthly cost of ownership"
                : "Analyze investment property cashflow and returns"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <ImportListingDialog onImported={handleImported} />
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Reset
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            disabled={!results}
          >
            <Download className="h-4 w-4 mr-2" />
            Download as PDF
          </Button>
        </div>
      </div>

      {importSummary && (
        <ImportSummaryNote
          summary={importSummary}
          onDismiss={() => setImportSummary(null)}
        />
      )}

      {/* Main content */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Input sections */}
        <div className="space-y-6">
          <PropertyInfoSection
            values={state.propertyInfo}
            onChange={updatePropertyInfo}
          />
          {!isOwnerOccupier && (
            <RentSection
              values={state.rent}
              squareMeters={state.propertyInfo.squareMeters}
              totalAllocableCosts={totalAllocableCosts}
              stateCode={state.propertyInfo.stateCode ?? initialState}
              onChange={updateRent}
            />
          )}
          <OperatingCostsSection
            values={state.operatingCosts}
            coldRentMonthly={results?.totalColdRentMonthly ?? 0}
            onChange={updateOperatingCosts}
          />
          <FinancingSection
            values={state.financing}
            purchasePrice={state.propertyInfo.purchasePrice}
            totalInvestment={totalInvestment}
            onChange={updateFinancing}
          />
        </div>

        {/* Results section - sticky on desktop */}
        <div
          id="evaluation-results"
          className="lg:sticky lg:top-6 lg:self-start space-y-6 scroll-mt-4"
        >
          <EvaluationSection
            results={results}
            isOwnerOccupier={isOwnerOccupier}
            isLoading={isLoading}
          />

          {results && <RedFlagsCard flags={results.redFlags ?? []} />}

          {/* Save Section */}
          <Card>
            <CardContent className="pt-6 space-y-2">
              <Input
                placeholder="Name this evaluation (optional)"
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
              />
              <Button
                onClick={handleSave}
                disabled={saveEvaluation.isPending || !results || isAtSaveLimit}
                className="w-full gap-2"
              >
                <Save className="h-4 w-4" />
                {saveEvaluation.isPending ? "Saving..." : "Save Evaluation"}
              </Button>
              {saveLimit !== null && !isAtSaveLimit && (
                <p
                  className="text-center text-xs text-muted-foreground"
                  data-testid="save-allowance"
                >
                  {savesRemaining} of {saveLimit} free saved properties left
                </p>
              )}
              {isAtSaveLimit && (
                <div
                  className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100"
                  data-testid="save-limit-reached"
                >
                  You've saved {saveLimit ?? 3} properties, the free limit. You
                  can still evaluate as many as you like.{" "}
                  <Link to="/pricing" className="font-medium underline">
                    Upgrade to save more
                  </Link>{" "}
                  or delete one below.
                </div>
              )}
              {shareUrl && (
                <div className="rounded-lg border p-3 space-y-2">
                  <p className="text-sm font-medium flex items-center gap-2">
                    <Share2 className="h-4 w-4" />
                    Share Link
                  </p>
                  <div className="flex gap-2">
                    <Input value={shareUrl} readOnly className="text-xs" />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleCopyShareUrl}
                    >
                      Copy
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <ExposeRequestCard
            key={listingRef.key}
            address={state.propertyInfo.address}
            defaultListing={listingRef.url}
            defaultAgentName={listingRef.agentName}
          />
        </div>
      </div>

      {/* Annual Cashflow Table */}
      {!isOwnerOccupier && results && results.annualRows.length > 0 && (
        <AnnualCashflowTable rows={results.annualRows} />
      )}

      {/* AfA Depreciation Card */}
      {!isOwnerOccupier && results && results.annualRows.length > 0 && (
        <AfaCard
          purchasePrice={state.propertyInfo.purchasePrice}
          buildingSharePercent={state.rent.buildingSharePercent}
          depreciationRatePercent={state.rent.depreciationRatePercent}
          marginalTaxRatePercent={state.rent.marginalTaxRatePercent}
          annualRows={results.annualRows}
        />
      )}

      {/* Mobile: keep the headline result in view while editing inputs */}
      {results && (
        <MobileResultBar
          cashflowAfterTax={results.monthlyCashflowAfterTax}
          redFlagCount={(results.redFlags ?? []).length}
          isOwnerOccupier={isOwnerOccupier}
        />
      )}

      {/* Saved Evaluations */}
      {savedEvals && savedEvals.data.length > 0 && (
        <SavedEvaluations
          evaluations={savedEvals.data}
          onDelete={handleDelete}
          onLoad={handleLoad}
          onCopyShare={handleCopyShareId}
          loadingId={loadingId}
        />
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PropertyEvaluationCalculator }
