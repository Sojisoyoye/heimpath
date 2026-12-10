/**
 * Processing Status Component
 * Shows processing progress with auto-polling
 */

import { useQueryClient } from "@tanstack/react-query"
import { AlertCircle, Check, Loader2 } from "lucide-react"
import { useEffect } from "react"
import { useDocumentStatus } from "@/hooks/queries"
import type { DocumentStatus } from "@/models/document"
import { queryKeys } from "@/query/queryKeys"

interface IProps {
  documentId: string
  status: DocumentStatus
  pageCount: number
  translatedPageCount?: number
  errorMessage?: string | null
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Document processing status indicator. */
function ProcessingStatus(props: IProps) {
  const { documentId, status, pageCount, translatedPageCount, errorMessage } =
    props
  const queryClient = useQueryClient()

  const isProcessing = status === "uploaded" || status === "processing"

  const { data: statusData } = useDocumentStatus(documentId, isProcessing)

  const currentStatus = statusData?.status ?? status

  // Auto-refetch document detail when processing completes
  useEffect(() => {
    if (
      statusData &&
      (statusData.status === "completed" || statusData.status === "failed")
    ) {
      queryClient.invalidateQueries({
        queryKey: queryKeys.documents.detail(documentId),
      })
    }
  }, [statusData, documentId, queryClient])

  if (currentStatus === "completed") {
    const knownCount = translatedPageCount ?? pageCount
    const allTranslated = knownCount >= pageCount
    const noneTranslated = knownCount === 0

    if (noneTranslated) {
      return (
        <div className="flex items-center gap-3 rounded-lg border p-4">
          <AlertCircle className="h-5 w-5 text-primary shrink-0" />
          <div>
            <p className="text-sm font-medium">
              Translation could not be completed
            </p>
            <p className="text-xs text-muted-foreground">
              0 of {pageCount} {pageCount === 1 ? "page" : "pages"} were
              translated — the document may be image-only or unsupported
            </p>
          </div>
        </div>
      )
    }

    if (!allTranslated) {
      return (
        <div className="flex items-center gap-3 rounded-lg border p-4">
          <AlertCircle className="h-5 w-5 text-primary shrink-0" />
          <div>
            <p className="text-sm font-medium">Partially translated</p>
            <p className="text-xs text-muted-foreground">
              {knownCount} of {pageCount} {pageCount === 1 ? "page" : "pages"}{" "}
              translated — some pages may be image-only
            </p>
          </div>
        </div>
      )
    }

    return (
      <div className="flex items-center gap-3 rounded-lg border p-4">
        <Check className="h-5 w-5 text-primary shrink-0" />
        <div>
          <p className="text-sm font-medium">Translation completed</p>
          <p className="text-xs text-muted-foreground">
            {pageCount} {pageCount === 1 ? "page" : "pages"} translated
          </p>
        </div>
      </div>
    )
  }

  if (currentStatus === "failed") {
    return (
      <div className="flex items-center gap-3 rounded-lg border p-4">
        <AlertCircle className="h-5 w-5 text-destructive shrink-0" />
        <div>
          <p className="text-sm font-medium text-destructive">
            Processing failed
          </p>
          {errorMessage && (
            <p className="text-xs text-muted-foreground mt-1">{errorMessage}</p>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-3 rounded-lg border p-4">
      <Loader2 className="h-5 w-5 text-primary animate-spin shrink-0" />
      <div>
        <p className="text-sm font-medium">
          {currentStatus === "uploaded"
            ? "Queued for processing..."
            : "Translating document..."}
        </p>
        <p className="text-xs text-muted-foreground">
          Processing {pageCount} {pageCount === 1 ? "page" : "pages"}. This may
          take a moment.
        </p>
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ProcessingStatus }
