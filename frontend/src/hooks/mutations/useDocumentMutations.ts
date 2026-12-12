/**
 * Document mutation hooks
 * React Query hooks for document upload and modifications
 */

import { useMutation, useQueryClient } from "@tanstack/react-query"
import useCustomToast from "@/hooks/useCustomToast"
import { queryKeys } from "@/query/queryKeys"
import { DocumentService } from "@/services/DocumentService"
import { reanalysisErrorMessage } from "./reanalysisError"

interface UploadDocumentArgs {
  file: File
  journeyStepId?: string
}

export function useUploadDocument() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ file, journeyStepId }: UploadDocumentArgs) =>
      DocumentService.uploadDocument(file, journeyStepId),
    onSuccess: (_data, { journeyStepId }) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.documents.all,
      })
      if (journeyStepId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.documents.byStep(journeyStepId),
        })
      }
    },
  })
}

export function useDeleteDocument() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (documentId: string) =>
      DocumentService.deleteDocument(documentId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.documents.all,
      })
    },
  })
}

export function useShareDocument() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (documentId: string) =>
      DocumentService.shareDocument(documentId),
    onSuccess: (_data, documentId) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.documents.detail(documentId),
      })
    },
  })
}

/**
 * Write a document's AI analyses again in the current UI language
 */
export function useReanalyzeDocument() {
  const queryClient = useQueryClient()
  const { showErrorToast } = useCustomToast()

  return useMutation({
    mutationFn: (documentId: string) =>
      DocumentService.reanalyzeDocument(documentId),
    onSuccess: (document, documentId) => {
      queryClient.setQueryData(queryKeys.documents.detail(documentId), document)
      queryClient.invalidateQueries({
        queryKey: queryKeys.documents.translation(documentId),
      })
    },
    onError: (err) => {
      showErrorToast(reanalysisErrorMessage(err))
    },
  })
}
