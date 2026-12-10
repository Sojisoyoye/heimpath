/**
 * Saved evaluations: open one from "Your properties" (?evaluation=<id>) or
 * from the saved list, and keep the record the current numbers belong to.
 */

import { useCallback, useEffect, useState } from "react"

import { ApiError } from "@/client"
import { CalculatorService } from "@/services/CalculatorService"
import { withDefaults } from "./evaluationState"
import type { SavedLoadError } from "./result/SavedEvaluationError"
import type { PropertyEvaluationState } from "./types"

/******************************************************************************
                              Types
******************************************************************************/

export interface ISavedRecord {
  id: string
  shareId: string | null
  name: string | null
  inputs: PropertyEvaluationState
}

type SavedLoad = "idle" | "loading" | SavedLoadError

/******************************************************************************
                              Functions
******************************************************************************/

async function fetchRecord(id: string): Promise<ISavedRecord> {
  const record = await CalculatorService.getPropertyEvaluation(id)
  return {
    id: record.id,
    shareId: record.shareId ?? null,
    name: record.name ?? null,
    inputs: withDefaults(record.inputs),
  }
}

/** 404 (deleted or another account's) and 422 (malformed id) can't recover. */
function loadErrorKind(err: unknown): SavedLoadError {
  return err instanceof ApiError && (err.status === 404 || err.status === 422)
    ? "missing"
    : "failed"
}

/******************************************************************************
                              Hook
******************************************************************************/

/**
 * `onOpened` receives the record's inputs once loaded; it sets the state
 * without counting as a user edit.
 */
function useSavedEvaluation(
  evaluationId: string | undefined,
  onOpened: (inputs: PropertyEvaluationState) => void,
) {
  const [saved, setSaved] = useState<ISavedRecord | null>(null)
  const [savedLoad, setSavedLoad] = useState<SavedLoad>(
    evaluationId ? "loading" : "idle",
  )
  const [attempt, setAttempt] = useState(0)
  const [loadingId, setLoadingId] = useState<string | null>(null)

  // Opened from "Your properties": load the saved numbers.
  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt retries
  useEffect(() => {
    if (!evaluationId) return
    let cancelled = false
    setSavedLoad("loading")
    fetchRecord(evaluationId)
      .then((record) => {
        if (cancelled) return
        onOpened(record.inputs)
        setSaved(record)
        setSavedLoad("idle")
      })
      .catch((err) => {
        if (!cancelled) setSavedLoad(loadErrorKind(err))
      })
    return () => {
      cancelled = true
    }
  }, [evaluationId, onOpened, attempt])

  const retryLoad = useCallback(() => setAttempt((n) => n + 1), [])

  /** Open a saved evaluation from the list; throws on failure. */
  const openSaved = useCallback(
    async (id: string) => {
      setLoadingId(id)
      try {
        const record = await fetchRecord(id)
        onOpened(record.inputs)
        setSaved(record)
      } finally {
        setLoadingId(null)
      }
    },
    [onOpened],
  )

  return { saved, setSaved, savedLoad, retryLoad, loadingId, openSaved }
}

export { useSavedEvaluation }
