/**
 * Delete and share actions for a document, with the confirm dialog and toasts.
 * Shared by the document list and the document detail page.
 */

import { useCallback } from "react"
import { useTranslation } from "react-i18next"

import { useDeleteDocument, useShareDocument } from "@/hooks/mutations"
import useCustomToast from "@/hooks/useCustomToast"

/******************************************************************************
                              Hook
******************************************************************************/

function useDocumentActions() {
  const { t } = useTranslation("documents")
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const deleteMutation = useDeleteDocument()
  const shareMutation = useShareDocument()

  /** Asks for confirmation, then deletes; `onDeleted` runs after success. */
  const deleteDocument = useCallback(
    (id: string, onDeleted?: () => void) => {
      if (!window.confirm(t("actions.confirmDelete"))) return
      deleteMutation.mutate(id, {
        onSuccess: () => {
          showSuccessToast(t("actions.deleted"))
          onDeleted?.()
        },
        onError: () => showErrorToast(t("actions.deleteFailed")),
      })
    },
    [t, deleteMutation, showSuccessToast, showErrorToast],
  )

  /** Creates a share link and copies it to the clipboard. */
  const shareDocument = useCallback(
    (id: string) => {
      shareMutation.mutate(id, {
        onSuccess: async (data) => {
          const url = `${window.location.origin}/documents/shared/${data.shareId}`
          try {
            await navigator.clipboard.writeText(url)
            showSuccessToast(t("actions.shareCopied"))
          } catch {
            showErrorToast(t("actions.shareFailed"))
          }
        },
        onError: () => showErrorToast(t("actions.shareFailed")),
      })
    },
    [t, shareMutation, showSuccessToast, showErrorToast],
  )

  return {
    deleteDocument,
    shareDocument,
    isDeleting: deleteMutation.isPending,
    isSharing: shareMutation.isPending,
  }
}

/******************************************************************************
                              Export
******************************************************************************/

export { useDocumentActions }
