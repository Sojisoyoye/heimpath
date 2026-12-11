/**
 * Property Evaluation Calculator
 * Two steps on one screen (in-app UX redesign §4.6): the inputs, then the
 * result. "Change the numbers" goes back to the inputs with the values kept.
 * Focus moves to the step's heading on every step change.
 */

import { Link } from "@tanstack/react-router"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { ANALYTICS_EVENTS } from "@/common/constants/analyticsEvents"
import { hasPaidAccess } from "@/common/constants/passes"
import { cn } from "@/common/utils"
import { useCustomToast } from "@/hooks"
import useAuth from "@/hooks/useAuth"
import { track } from "@/lib/analytics"
import { handleError } from "@/utils"
import {
  clearStorage,
  createInitialState,
  loadFromStorage,
  saveToStorage,
} from "./evaluationState"
import { EvaluationInputs } from "./inputs/EvaluationInputs"
import { EvaluationResult } from "./result/EvaluationResult"
import { SavedEvaluationError } from "./result/SavedEvaluationError"
import { SampleFlatNote } from "./SampleFlatNote"
import { SavedEvaluations } from "./SavedEvaluations"
import { createSampleState } from "./sampleListing"
import type {
  PropertyEvaluationCalculatorProps,
  PropertyEvaluationState,
} from "./types"
import { useEvaluationSaving } from "./useEvaluationSaving"
import { useInputUpdaters } from "./useInputUpdaters"
import { useListingImport } from "./useListingImport"
import { usePropertyEvaluation } from "./usePropertyEvaluation"
import { useSavedEvaluation } from "./useSavedEvaluation"
import { useUntrackedState } from "./useUntrackedState"

/******************************************************************************
                              Types
******************************************************************************/

type Step = "inputs" | "result"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Property evaluation: inputs, then the result. */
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
    evaluationId,
    headingLevel = 1,
    showInputsTitle = true,
    onStepChange,
    sample = false,
    onLeaveSample,
    className,
  } = props

  const { t } = useTranslation("evaluate")
  const isOwnerOccupier = propertyUse === "live_in"
  const storageKey = journeyId || "standalone"

  // The demo's sample listing never comes from (or goes to) the stored draft,
  // so trying it doesn't replace the visitor's own numbers.
  const [state, setState] = useState<PropertyEvaluationState>(() =>
    sample
      ? createSampleState()
      : loadFromStorage(
          journeyId,
          initialState,
          initialPurchasePrice ?? initialBudget,
          initialSquareMeters,
          initialMonthlyRent,
        ),
  )
  const [step, setStep] = useState<Step>(
    evaluationId || sample ? "result" : "inputs",
  )
  // A saved evaluation is open: its numbers don't replace the draft.
  const [viewingSaved, setViewingSaved] = useState(!!evaluationId)
  const pendingFocus = useRef<Step | null>(null)

  const effectiveState = useMemo(
    () =>
      isOwnerOccupier
        ? { ...state, rent: { ...state.rent, rentPerSqm: 0, parkingRent: 0 } }
        : state,
    [state, isOwnerOccupier],
  )
  const { results, isStale, error, retry } =
    usePropertyEvaluation(effectiveState)

  const setStateUntracked = useUntrackedState(state, setState, !!results)
  const listingImport = useListingImport(state, setStateUntracked)
  const openSavedInputs = useCallback(
    (inputs: PropertyEvaluationState) => {
      setViewingSaved(true)
      setStateUntracked(inputs)
    },
    [setStateUntracked],
  )

  const { showErrorToast } = useCustomToast()
  const { user } = useAuth()
  const paid = hasPaidAccess(user)
  // The API decides what the result contains; before the first result, go by
  // the user's access.
  const fullReport = results ? results.fullReport !== false : paid
  const updaters = useInputUpdaters(setState)
  const { saved, setSaved, savedLoad, retryLoad, loadingId, openSaved } =
    useSavedEvaluation(evaluationId, openSavedInputs)
  const saving = useEvaluationSaving({
    state,
    hasResults: !!results,
    fullReport,
    journeyStepId,
    saved,
    setSaved,
  })

  // Keep a draft only while the form is open: once the user sees the result,
  // the next "Check a property" starts empty (the numbers stay in memory for
  // Save, Edit and the PDF).
  useEffect(() => {
    if (!sample && !viewingSaved && step === "inputs")
      saveToStorage(storageKey, state)
  }, [storageKey, state, viewingSaved, step, sample])

  // The demo's result is on screen: count it once per visit.
  const hasDemoResult = sample && step === "result" && !!results && !isStale
  const demoTracked = useRef(false)
  useEffect(() => {
    if (!hasDemoResult || demoTracked.current) return
    demoTracked.current = true
    track(ANALYTICS_EVENTS.demoResultViewed)
  }, [hasDemoResult])

  useEffect(() => {
    onStepChange?.(step)
  }, [step, onStepChange])

  /** Focus a step's heading once it renders after a step change. */
  const focusOnArrival = useCallback(
    (target: Step) => (element: HTMLHeadingElement | null) => {
      if (!element || pendingFocus.current !== target) return
      pendingFocus.current = null
      element.focus({ preventScroll: true })
    },
    [],
  )
  const resultHeadingRef = useMemo(
    () => focusOnArrival("result"),
    [focusOnArrival],
  )
  const inputsHeadingRef = useMemo(
    () => focusOnArrival("inputs"),
    [focusOnArrival],
  )

  const goTo = (next: Step) => {
    pendingFocus.current = next
    setStep(next)
    saving.closeShare()
    if (typeof window !== "undefined") window.scrollTo({ top: 0 })
  }

  const handleReset = () => {
    // In the demo, starting again means leaving the sample for your own apartment.
    if (sample && onLeaveSample) {
      onLeaveSample()
      return
    }
    const newState = createInitialState(
      initialState,
      initialBudget,
      initialSquareMeters,
      initialMonthlyRent,
    )
    setViewingSaved(false)
    setStateUntracked(newState)
    saveToStorage(storageKey, newState)
  }

  const handleExport = async () => {
    if (!results) return
    try {
      const { generateEvaluationPdf } = await import("./GenerateEvaluationPdf")
      await generateEvaluationPdf(state, results, isOwnerOccupier)
    } catch {
      showErrorToast(t("page.pdfFailed"))
    }
  }

  const handleLoad = async (id: string) => {
    try {
      await openSaved(id)
      goTo("result")
    } catch (err) {
      handleError.call(showErrorToast, err as Error)
    }
  }

  if (savedLoad === "missing" || savedLoad === "failed") {
    return (
      <div className={className}>
        <SavedEvaluationError
          kind={savedLoad}
          onRetry={retryLoad}
          headingLevel={headingLevel}
        />
      </div>
    )
  }

  return (
    <div className={cn("pt-2", className)}>
      {sample && onLeaveSample && <SampleFlatNote onLeave={onLeaveSample} />}
      {journeyId && (
        <Link
          to="/journeys/$journeyId"
          params={{ journeyId }}
          search={{ phase: undefined }}
          className="mx-auto mb-6 block max-w-[760px] text-sm text-ink-3 hover:text-foreground"
        >
          {t("page.backToPlan")}
        </Link>
      )}
      {step === "inputs" ? (
        <EvaluationInputs
          state={state}
          isOwnerOccupier={isOwnerOccupier}
          coldRentMonthly={results?.totalColdRentMonthly ?? 0}
          initialStateCode={initialState}
          canImport={paid}
          importSummary={listingImport.importSummary}
          showTitle={showInputsTitle}
          headingLevel={headingLevel}
          headingRef={inputsHeadingRef}
          {...updaters}
          onImported={listingImport.handleImported}
          onDismissImport={listingImport.dismissImport}
          onReset={handleReset}
          onSubmit={() => {
            if (!sample) clearStorage(storageKey)
            goTo("result")
          }}
        >
          {saving.savedEvals && saving.savedEvals.data.length > 0 && (
            <SavedEvaluations
              evaluations={saving.savedEvals.data}
              onDelete={saving.handleDelete}
              onLoad={handleLoad}
              loadingId={loadingId}
            />
          )}
        </EvaluationInputs>
      ) : (
        <EvaluationResult
          results={savedLoad === "loading" || isStale ? null : results}
          error={savedLoad === "loading" ? null : error}
          onRetry={retry}
          headingRef={resultHeadingRef}
          inputs={state}
          isOwnerOccupier={isOwnerOccupier}
          fullReport={fullReport}
          // The breadcrumb names the saved property only while its numbers
          // are the ones shown.
          savedName={
            saving.isSaved && saved
              ? (saved.name ?? t("page.savedFallbackName"))
              : null
          }
          headingLevel={headingLevel}
          save={saving.saveState}
          onSave={() => saving.handleSave()}
          onEdit={() => goTo("inputs")}
          onDownloadPdf={handleExport}
          onShare={saving.handleShare}
          share={saving.share}
          listing={listingImport.listing}
        />
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PropertyEvaluationCalculator }
