/**
 * Plan actions shared by the plans list, the plan page and the read-only
 * plan: deleting a plan and adding a finished purchase to the portfolio,
 * each with its success and error toasts.
 */

import { useNavigate } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ApiError } from "@/client"
import { useCreatePropertyFromJourney } from "@/hooks/mutations"
import { useDeleteJourney } from "@/hooks/mutations/useJourneyMutations"
import useCustomToast from "@/hooks/useCustomToast"

/******************************************************************************
                              Hooks
******************************************************************************/

/** Delete a plan; `onDeleted` runs after the "Plan deleted" toast. */
function useDeletePlan() {
  const { t } = useTranslation("plan")
  const deleteJourney = useDeleteJourney()
  const { showSuccessToast, showErrorToast } = useCustomToast()

  const deletePlan = (journeyId: string, onDeleted: () => void) => {
    deleteJourney.mutate(journeyId, {
      onSuccess: () => {
        showSuccessToast(t("delete.success"))
        onDeleted()
      },
      onError: () => {
        showErrorToast(t("delete.error"))
      },
    })
  }

  return { deletePlan, isPending: deleteJourney.isPending }
}

/** Create a portfolio property from a finished journey and open it. */
function useAddToPortfolio() {
  const { t } = useTranslation("plan")
  const navigate = useNavigate()
  const createFromJourney = useCreatePropertyFromJourney()
  const { showSuccessToast, showErrorToast } = useCustomToast()

  const addToPortfolio = (journeyId: string) => {
    createFromJourney.mutate(journeyId, {
      onSuccess: (property) => {
        showSuccessToast(t("portfolio.added"))
        navigate({
          to: "/portfolio/$propertyId",
          params: { propertyId: property.id },
        })
      },
      onError: (err) => {
        const message =
          err instanceof ApiError && err.status === 409
            ? t("portfolio.alreadyLinked")
            : t("portfolio.failed")
        showErrorToast(message)
      },
    })
  }

  return { addToPortfolio, isPending: createFromJourney.isPending }
}

/** The two things the pass unlocks on a saved plan. */
function usePlanUnlockFeatures(): string[] {
  const { t } = useTranslation("plan")
  return [t("unlock.tickOff"), t("unlock.startNew")]
}

/******************************************************************************
                              Export
******************************************************************************/

export { useAddToPortfolio, useDeletePlan, usePlanUnlockFeatures }
