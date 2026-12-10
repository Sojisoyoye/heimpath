/**
 * Contract Explainer Mutation Hooks
 */

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import useCustomToast from "@/hooks/useCustomToast"
import { queryKeys } from "@/query/queryKeys"
import { ContractService } from "@/services/ContractService"

/**
 * Upload a PDF and trigger AI contract analysis.
 * Errors are shown inline by the caller (see ContractExplainerPage), not as a toast.
 */
export function useAnalyzeContract() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (file: File) => ContractService.analyzeContract(file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.contracts.all })
    },
  })
}

/**
 * Analyze pasted contract text.
 * Errors are shown inline by the caller (see ContractExplainerPage), not as a toast.
 */
export function useAnalyzeContractText() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (text: string) => ContractService.analyzeContractText(text),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.contracts.all })
    },
  })
}

/**
 * Generate a shareable link for a contract analysis
 */
export function useShareContractAnalysis(analysisId: string) {
  const queryClient = useQueryClient()
  const { t } = useTranslation("contract")
  const { showSuccessToast, showErrorToast } = useCustomToast()

  return useMutation({
    mutationFn: () => ContractService.shareAnalysis(analysisId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.contracts.detail(analysisId),
      })
      queryClient.invalidateQueries({
        queryKey: queryKeys.contracts.all,
      })
      showSuccessToast(t("share.generated"))
    },
    onError: () => {
      showErrorToast(t("share.failed"))
    },
  })
}

/**
 * Permanently delete a contract analysis (its share link stops working too)
 */
export function useDeleteContractAnalysis() {
  const queryClient = useQueryClient()
  const { t } = useTranslation("contract")
  const { showSuccessToast, showErrorToast } = useCustomToast()

  return useMutation({
    mutationFn: (analysisId: string) =>
      ContractService.deleteAnalysis(analysisId),
    onSuccess: (_data, analysisId) => {
      queryClient.removeQueries({
        queryKey: queryKeys.contracts.detail(analysisId),
      })
      queryClient.invalidateQueries({ queryKey: queryKeys.contracts.all })
      showSuccessToast(t("delete.deleted"))
    },
    onError: () => {
      showErrorToast(t("delete.failed"))
    },
  })
}
