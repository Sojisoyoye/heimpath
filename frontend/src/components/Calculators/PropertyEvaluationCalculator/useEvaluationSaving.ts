/**
 * Save, share and delete for the evaluation result. Sharing stays opt-in:
 * the link is only created from the share control.
 */

import { useState } from "react"
import { useTranslation } from "react-i18next"
import { ApiError } from "@/client"
import { ANALYTICS_EVENTS } from "@/common/constants/analyticsEvents"
import { useCustomToast } from "@/hooks"
import {
  useDeletePropertyEvaluation,
  useSavePropertyEvaluation,
} from "@/hooks/mutations/useCalculatorMutations"
import { useUserPropertyEvaluations } from "@/hooks/queries/useCalculatorQueries"
import { track } from "@/lib/analytics"
import { handleError } from "@/utils"
import type { ISaveState } from "./result/ResultActions"
import type { PropertyEvaluationState } from "./types"
import type { ISavedRecord } from "./useSavedEvaluation"

interface IOptions {
  state: PropertyEvaluationState
  hasResults: boolean
  fullReport: boolean
  journeyStepId?: string
  saved: ISavedRecord | null
  setSaved: (record: ISavedRecord | null) => void
}

/** Save state and handlers for the result step. */
function useEvaluationSaving(options: IOptions) {
  const { state, hasResults, fullReport, journeyStepId, saved, setSaved } =
    options
  const [shareOpen, setShareOpen] = useState(false)
  const [limitReached, setLimitReached] = useState(false)
  const { t } = useTranslation("evaluate")
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const saveEvaluation = useSavePropertyEvaluation()
  const deleteEvaluation = useDeletePropertyEvaluation()
  const { data: savedEvals } = useUserPropertyEvaluations()

  const saveLimit = savedEvals?.limit ?? null
  const savesRemaining = savedEvals?.remaining ?? null
  const isSaved = saved !== null && saved.inputs === state

  const saveState: ISaveState = {
    canSave: fullReport || (saveLimit ?? 0) > 0,
    isPending: saveEvaluation.isPending,
    isSaved,
    isAtLimit: limitReached || (savesRemaining !== null && savesRemaining <= 0),
    limit: saveLimit,
    remaining: savesRemaining,
  }

  const handleSave = (openShare = false) => {
    if (!hasResults) return
    const inputs = state
    saveEvaluation.mutate(
      {
        name: inputs.propertyInfo.address.trim() || undefined,
        journeyStepId: journeyStepId || undefined,
        inputs,
      },
      {
        onSuccess: (record) => {
          setSaved({
            id: record.id,
            shareId: record.shareId ?? null,
            name: record.name ?? null,
            inputs,
          })
          setShareOpen(openShare)
          showSuccessToast(t("actions.savedToast"))
          track(ANALYTICS_EVENTS.evaluationSaved)
        },
        onError: (err) => {
          if (err instanceof ApiError && err.status === 402) {
            setLimitReached(true)
            showErrorToast(t("actions.saveNeedsPassToast"))
            return
          }
          handleError.call(showErrorToast, err as Error)
        },
      },
    )
  }

  const handleShare = () => {
    if (isSaved) {
      setShareOpen((open) => !open)
      return
    }
    handleSave(true)
  }

  const handleDelete = (id: string) => {
    deleteEvaluation.mutate(id, {
      onSuccess: () => {
        setLimitReached(false)
        if (saved?.id === id) setSaved(null)
        showSuccessToast(t("actions.deletedToast"))
      },
    })
  }

  const share =
    shareOpen && saved && (fullReport || saved.shareId)
      ? { recordId: saved.id, shareId: saved.shareId }
      : null

  return {
    savedEvals,
    saveState,
    isSaved,
    share,
    closeShare: () => setShareOpen(false),
    handleSave,
    handleShare,
    handleDelete,
  }
}

export { useEvaluationSaving }
