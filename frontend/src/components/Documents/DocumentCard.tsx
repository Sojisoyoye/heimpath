/**
 * Document Card Component
 * Displays a document summary in a card format
 */

import { Link } from "@tanstack/react-router"
import {
  AlertCircle,
  CheckCircle,
  Clock,
  FileText,
  Loader2,
  Share2,
  Trash2,
} from "lucide-react"
import { useTranslation } from "react-i18next"

import { cn } from "@/common/utils"
import { formatDate, formatNumber } from "@/common/utils/formatters"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { DocumentStatus, DocumentSummary } from "@/models/document"
import { autoDeleteLabel, documentTypeLabel } from "./labels"

interface IProps {
  document: DocumentSummary
  className?: string
  onDelete?: (id: string) => void
  onShare?: (id: string) => void
}

/******************************************************************************
                              Constants
******************************************************************************/

const STATUS_CONFIG: Record<
  DocumentStatus,
  { icon: typeof Clock; className: string }
> = {
  uploaded: { icon: Clock, className: "" },
  processing: { icon: Loader2, className: "" },
  completed: { icon: CheckCircle, className: "" },
  failed: { icon: AlertCircle, className: "text-destructive" },
}

const CREATED_AT_FORMAT: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
}

/** Format file size for display. */
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${formatNumber(bytes / 1024, 1)} KB`
  return `${formatNumber(bytes / (1024 * 1024), 1)} MB`
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Document summary card. */
function DocumentCard(props: Readonly<IProps>) {
  const { document: doc, className, onDelete, onShare } = props
  const { t } = useTranslation("documents")

  const statusConfig = STATUS_CONFIG[doc.status]
  const StatusIcon = statusConfig.icon
  const isCompleted = doc.status === "completed"

  return (
    <Link
      to="/documents/$documentId"
      params={{ documentId: doc.id }}
      className="block"
    >
      <Card
        className={cn("transition-colors hover:bg-muted/50 group", className)}
      >
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <FileText className="h-5 w-5 text-primary shrink-0" />
              <CardTitle className="text-sm font-semibold group-hover:underline truncate">
                {doc.originalFilename}
              </CardTitle>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {isCompleted && onShare && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  aria-label={t("actions.share")}
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    onShare(doc.id)
                  }}
                >
                  <Share2 className="h-3.5 w-3.5" />
                </Button>
              )}
              {onDelete && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground hover:text-destructive"
                  aria-label={t("actions.delete")}
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    onDelete(doc.id)
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
              <Badge
                variant="outline"
                className={cn("text-xs gap-1", statusConfig.className)}
              >
                <StatusIcon
                  className={cn(
                    "h-3 w-3",
                    doc.status === "processing" && "animate-spin",
                  )}
                />
                {t(`status.${doc.status}`)}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <Badge variant="outline" className="text-xs">
              {documentTypeLabel(t, doc.documentType)}
            </Badge>
            <span>{t("pages", { count: doc.pageCount })}</span>
            <span>{formatFileSize(doc.fileSizeBytes)}</span>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            {formatDate(doc.createdAt, CREATED_AT_FORMAT)}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {autoDeleteLabel(t, doc.expiresAt)}
          </p>
        </CardContent>
      </Card>
    </Link>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { DocumentCard, STATUS_CONFIG }
