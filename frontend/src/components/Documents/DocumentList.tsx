/**
 * Document List Component
 * Grid of DocumentCards with filtering and pagination
 */

import { FileText, RefreshCw, Search } from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useDocuments } from "@/hooks/queries"
import type { DocumentStatus, DocumentType } from "@/models/document"
import { DocumentCard } from "./DocumentCard"
import { documentTypeLabel } from "./labels"
import { useDocumentActions } from "./useDocumentActions"

interface IProps {
  pageSize?: number
}

/******************************************************************************
                              Constants
******************************************************************************/

const DOCUMENT_TYPE_OPTIONS: DocumentType[] = [
  "kaufvertrag",
  "mietvertrag",
  "expose",
  "nebenkostenabrechnung",
  "grundbuchauszug",
  "teilungserklaerung",
  "hausgeldabrechnung",
  "unknown",
]

const STATUS_OPTIONS: DocumentStatus[] = [
  "uploaded",
  "processing",
  "completed",
  "failed",
]

const ALL_TYPES = "all_types"
const ALL_STATUSES = "all_statuses"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Paginated grid of document cards with filters. */
function DocumentList(props: Readonly<IProps>) {
  const { pageSize = 12 } = props
  const { t } = useTranslation("documents")
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [documentType, setDocumentType] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const { deleteDocument, shareDocument } = useDocumentActions()

  const filters = useMemo(
    () => ({
      search: debouncedSearch || undefined,
      documentType: documentType || undefined,
      status: statusFilter || undefined,
    }),
    [debouncedSearch, documentType, statusFilter],
  )

  const { data, isLoading, error, refetch } = useDocuments(
    page,
    pageSize,
    filters,
  )

  // Clean up debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    }
  }, [])

  // Functions

  const handleSearchChange = useCallback((value: string) => {
    setSearchInput(value)
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    debounceTimerRef.current = setTimeout(() => {
      setDebouncedSearch(value)
      setPage(1)
    }, 300)
  }, [])

  const handleTypeChange = useCallback((value: string) => {
    setDocumentType(value === ALL_TYPES ? "" : value)
    setPage(1)
  }, [])

  const handleStatusChange = useCallback((value: string) => {
    setStatusFilter(value === ALL_STATUSES ? "" : value)
    setPage(1)
  }, [])

  const handleDelete = useCallback(
    (id: string) => deleteDocument(id),
    [deleteDocument],
  )

  // Render

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <FileText className="h-12 w-12 text-muted-foreground/50 mb-4" />
        <h3 className="text-lg font-medium">{t("list.loadError")}</h3>
        <p className="text-sm text-muted-foreground mt-1 mb-4">
          {t("list.loadErrorMessage")}
        </p>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          <RefreshCw className="mr-2 h-4 w-4" />
          {t("list.retry")}
        </Button>
      </div>
    )
  }

  const totalPages = data ? Math.ceil(data.total / pageSize) : 0
  const isFiltered = Boolean(debouncedSearch || documentType || statusFilter)

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t("list.searchPlaceholder")}
            value={searchInput}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          value={documentType || ALL_TYPES}
          onValueChange={handleTypeChange}
        >
          <SelectTrigger className="w-full sm:w-48">
            <SelectValue placeholder={t("list.typePlaceholder")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_TYPES}>{t("list.allTypes")}</SelectItem>
            {DOCUMENT_TYPE_OPTIONS.map((type) => (
              <SelectItem key={type} value={type}>
                {documentTypeLabel(t, type)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={statusFilter || ALL_STATUSES}
          onValueChange={handleStatusChange}
        >
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue placeholder={t("list.statusPlaceholder")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_STATUSES}>
              {t("list.allStatuses")}
            </SelectItem>
            {STATUS_OPTIONS.map((status) => (
              <SelectItem key={status} value={status}>
                {t(`status.${status}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-36 rounded-lg border bg-muted/50 animate-pulse"
            />
          ))}
        </div>
      ) : !data?.data.length ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <FileText className="h-12 w-12 text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-medium">
            {isFiltered ? t("list.noResults") : t("list.noDocuments")}
          </h3>
          <p className="text-sm text-muted-foreground mt-1">
            {isFiltered ? t("list.adjustFilters") : t("list.uploadFirst")}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.data.map((doc) => (
              <DocumentCard
                key={doc.id}
                document={doc}
                onDelete={handleDelete}
                onShare={shareDocument}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                {t("list.previous")}
              </Button>
              <span className="text-sm text-muted-foreground">
                {t("pageOf", { page, total: totalPages })}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
              >
                {t("list.next")}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { DocumentList }
