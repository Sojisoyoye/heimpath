/**
 * Documents List Page
 * Upload and browse translated documents
 */

import { createFileRoute } from "@tanstack/react-router"
import { FileText } from "lucide-react"
import { useTranslation } from "react-i18next"
import { requireFeature } from "@/common/utils/featureGuard"
import { DocumentList, DocumentUploadForm } from "@/components/Documents"
import { Card, CardContent } from "@/components/ui/card"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/documents/")({
  component: DocumentsPage,
  beforeLoad: requireFeature("documents"),
  head: () => ({
    meta: [{ title: i18next.t("documents:page.metaTitle") }],
  }),
})

/******************************************************************************
                              Constants
******************************************************************************/

const SUPPORTED_TYPES = [
  "kaufvertrag",
  "grundbuch",
  "teilungserklaerung",
  "mietvertrag",
  "wegProtokoll",
] as const

/******************************************************************************
                              Components
******************************************************************************/

/** Responsive grid showing what document types HeimPath can analyse. */
function SupportedDocumentTypes() {
  const { t } = useTranslation("documents")
  return (
    <div>
      <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
        {t("page.supportedHeading")}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {SUPPORTED_TYPES.map((type) => (
          <Card key={type}>
            <CardContent className="p-4 space-y-1">
              <p className="text-sm font-medium leading-snug">
                {t(`page.supported.${type}.title`)}
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t(`page.supported.${type}.description`)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

/** Default component. Documents listing page with upload. */
function DocumentsPage() {
  const { t } = useTranslation("documents")
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <FileText className="h-6 w-6" />
          {t("page.title")}
        </h1>
        <p className="text-muted-foreground">{t("page.subtitle")}</p>
      </div>

      {/* Upload zone */}
      <DocumentUploadForm />

      {/* Supported document types */}
      <SupportedDocumentTypes />

      {/* Document list */}
      <div>
        <h2 className="text-lg font-semibold mb-4">
          {t("page.yourDocuments")}
        </h2>
        <DocumentList pageSize={12} />
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default DocumentsPage
