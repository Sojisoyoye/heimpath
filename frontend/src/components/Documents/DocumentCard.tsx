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

import { formatAutoDeleteLabel } from "@/common/constants/dataRetention"
import { cn } from "@/common/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type {
  DocumentStatus,
  DocumentSummary,
  DocumentType,
} from "@/models/document"

interface IProps {
  document: DocumentSummary
  className?: string
  onDelete?: (id: string) => void
  onShare?: (id: string) => void
}

/******************************************************************************
                              Constants
******************************************************************************/

const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  kaufvertrag: "Purchase Agreement",
  mietvertrag: "Rental Agreement",
  expose: "Property Listing",
  nebenkostenabrechnung: "Utility Bill",
  grundbuchauszug: "Land Register",
  teilungserklaerung: "Division Declaration",
  hausgeldabrechnung: "Condo Fee Statement",
  wohnungsgrundriss: "Floor Plan",
  weg_protokolle: "WEG Meeting Minutes",
  unknown: "Unknown",
}

const STATUS_CONFIG: Record<
  DocumentStatus,
  { label: string; icon: typeof Clock; className: string }
> = {
  uploaded: {
    label: "Uploaded",
    icon: Clock,
    className: "",
  },
  processing: {
    label: "Processing",
    icon: Loader2,
    className: "",
  },
  completed: {
    label: "Completed",
    icon: CheckCircle,
    className: "",
  },
  failed: {
    label: "Failed",
    icon: AlertCircle,
    className: "text-destructive",
  },
}

/** Format file size for display. */
function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Document summary card. */
function DocumentCard(props: IProps) {
  const { document: doc, className, onDelete, onShare } = props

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
                {statusConfig.label}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <Badge variant="outline" className="text-xs">
              {DOCUMENT_TYPE_LABELS[doc.documentType]}
            </Badge>
            <span>
              {doc.pageCount} {doc.pageCount === 1 ? "page" : "pages"}
            </span>
            <span>{formatFileSize(doc.fileSizeBytes)}</span>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            {new Date(doc.createdAt).toLocaleDateString("en-US", {
              year: "numeric",
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {formatAutoDeleteLabel(doc.expiresAt)}
          </p>
        </CardContent>
      </Card>
    </Link>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { DOCUMENT_TYPE_LABELS, DocumentCard, STATUS_CONFIG }
