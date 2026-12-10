/**
 * Analytics for the evaluation: count user edits only. evaluation_started
 * fires on /evaluate, calculator_used once a result is shown. Programmatic
 * state changes (reset, opening a saved evaluation, a listing import) go
 * through the returned setter so they never count.
 */

import { useRouterState } from "@tanstack/react-router"
import { type Dispatch, type SetStateAction, useCallback } from "react"

import {
  ANALYTICS_CALCULATORS,
  ANALYTICS_EVENTS,
} from "@/common/constants/analyticsEvents"
import useTrackOnFirstChange from "@/hooks/useTrackOnFirstChange"
import type { PropertyEvaluationState } from "./types"

/** Returns a state setter that doesn't count as a user edit. */
function useUntrackedState(
  state: PropertyEvaluationState,
  setState: Dispatch<SetStateAction<PropertyEvaluationState>>,
  hasResults: boolean,
) {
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
    hasResults,
    ANALYTICS_EVENTS.calculatorUsed,
    { calculator: ANALYTICS_CALCULATORS.propertyEvaluation },
  )
  return useCallback(
    (next: PropertyEvaluationState) => {
      setStartedBaseline(next)
      setUsedBaseline(next)
      setState(next)
    },
    [setStartedBaseline, setUsedBaseline, setState],
  )
}

export { useUntrackedState }
