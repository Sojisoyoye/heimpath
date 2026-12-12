/**
 * Document Detail Page
 * Shows processing status, translation, clauses, and risk warnings
 */

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import {
  AlertTriangle,
  ArrowLeft,
  FileText,
  Share2,
  Trash2,
} from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { requireFeature } from "@/common/utils/featureGuard"
import { AnalysisLanguageNotice } from "@/components/Common/AnalysisLanguageNotice"
import ErrorBoundary from "@/components/Common/ErrorBoundary"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import {
  ClauseAnalysis,
  ClauseHighlights,
  ProcessingStatus,
  RiskWarnings,
  TranslationViewer,
  TypeAnalysis,
} from "@/components/Documents"
import {
  autoDeleteLabel,
  documentTypeLabel,
} from "@/components/Documents/labels"
import { useDocumentActions } from "@/components/Documents/useDocumentActions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useReanalyzeDocument } from "@/hooks/mutations"
import { useDocument } from "@/hooks/queries"
import { i18next } from "@/i18n"
import type { DocumentTranslation } from "@/models/document"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/documents/$documentId")({
  component: DocumentDetailPageWithBoundary,
  beforeLoad: requireFeature("documents"),
  head: () => ({
    meta: [{ title: i18next.t("documents:page.detailMetaTitle") }],
  }),
})

/******************************************************************************
                              Functions
******************************************************************************/

/** True when the translation holds text written by the AI analyses. */
function hasAiAnalysis(translation: DocumentTranslation): boolean {
  return Boolean(
    translation.kaufvertragAnalysis ||
      translation.typeAnalysis ||
      translation.clausesDetected.some((clause) => clause.riskReason),
  )
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Document detail page. */
function DocumentDetailPage() {
  const { documentId } = Route.useParams()
  const navigate = useNavigate()
  const { data: doc, isLoading, error } = useDocument(documentId)
  const [activeTab, setActiveTab] = useState("translation")
  const { t } = useTranslation("documents")
  const { t: tDisclaimer } = useTranslation("disclaimer")
  const { deleteDocument, shareDocument, isDeleting, isSharing } =
    useDocumentActions()
  const { mutate: reanalyze, isPending: isReanalyzing } = useReanalyzeDocument()

  // Functions

  const handleDelete = () =>
    deleteDocument(documentId, () => navigate({ to: "/documents" }))

  const handleShare = () => shareDocument(documentId)

  // Render

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <div className="rounded-lg border p-6 text-center">
          <h2 className="text-lg font-semibold text-foreground">
            {t("detail.loadErrorTitle")}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("detail.loadErrorMessage")}
          </p>
        </div>
      </div>
    )
  }

  if (isLoading || !doc) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 bg-muted rounded animate-pulse" />
        <div className="h-16 bg-muted rounded animate-pulse" />
        <div className="h-96 bg-muted rounded animate-pulse" />
      </div>
    )
  }

  const isCompleted = doc.status === "completed"
  const translation = doc.translation

  // Pass 0 when completed but no translation record so banner shows amber, not green
  const translatedPageCount = translation
    ? translation.translatedPages.filter((p) => !!p.translatedText).length
    : isCompleted
      ? 0
      : undefined

  return (
    <div className="space-y-6">
      {/* Back link and header */}
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/documents">
            <ArrowLeft className="h-4 w-4 mr-1" />
            {t("actions.back")}
          </Link>
        </Button>
        <div className="min-w-48 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <FileText className="h-5 w-5 text-muted-foreground shrink-0" />
            <h1 className="text-xl font-bold truncate">
              {doc.originalFilename}
            </h1>
          </div>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <Badge variant="outline" className="text-xs">
              {documentTypeLabel(t, doc.documentType)}
            </Badge>
            <span className="text-sm text-muted-foreground">
              {t("pages", { count: doc.pageCount })}
            </span>
            <span className="text-sm text-muted-foreground">
              · {autoDeleteLabel(t, doc.expiresAt)}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isCompleted && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleShare}
              disabled={isSharing}
            >
              <Share2 className="h-4 w-4 mr-1" />
              {t("actions.share")}
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={handleDelete}
            disabled={isDeleting}
          >
            <Trash2 className="h-4 w-4 mr-1" />
            {t("actions.delete")}
          </Button>
        </div>
      </div>

      {/* Processing status */}
      <ProcessingStatus
        documentId={doc.id}
        status={doc.status}
        pageCount={doc.pageCount}
        translatedPageCount={translatedPageCount}
        errorMessage={doc.errorMessage}
      />

      {/* Translation content (only when completed) */}
      {isCompleted && translation && (
        <>
          {hasAiAnalysis(translation) && (
            <AnalysisLanguageNotice
              language={translation.language ?? "en"}
              isPending={isReanalyzing}
              onRerun={() => reanalyze(documentId)}
            />
          )}
          <LegalDisclaimer variant="legal">
            {tDisclaimer("aiOutput")}
          </LegalDisclaimer>
          {translation.requiresManualReview && (
            <div className="flex items-start gap-3 text-sm">
              <AlertTriangle className="h-5 w-5 shrink-0 text-primary mt-0.5" />
              <div>
                <p className="font-semibold">{t("detail.manualReviewTitle")}</p>
                <p className="mt-1 text-muted-foreground">
                  {t("detail.manualReviewBody")}
                </p>
              </div>
            </div>
          )}
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="h-auto max-w-full flex-wrap">
              <TabsTrigger value="translation">
                {t("detail.tabs.translation")}
              </TabsTrigger>
              <TabsTrigger value="clauses">
                {t("detail.tabs.clauses", {
                  number: translation.clausesDetected.length,
                })}
              </TabsTrigger>
              <TabsTrigger value="warnings">
                {t("detail.tabs.warnings", {
                  number: translation.riskWarnings.length,
                })}
              </TabsTrigger>
              {(translation.kaufvertragAnalysis ||
                translation.typeAnalysis) && (
                <TabsTrigger value="analysis">
                  {t("detail.tabs.analysis")}
                </TabsTrigger>
              )}
            </TabsList>

            <TabsContent value="translation" className="mt-4">
              <TranslationViewer
                pages={translation.translatedPages}
                glossaryLinks={translation.glossaryLinks}
              />
            </TabsContent>

            <TabsContent value="clauses" className="mt-4">
              <ClauseHighlights clauses={translation.clausesDetected} />
            </TabsContent>

            <TabsContent value="warnings" className="mt-4">
              <RiskWarnings warnings={translation.riskWarnings} />
            </TabsContent>

            {(translation.kaufvertragAnalysis || translation.typeAnalysis) && (
              <TabsContent value="analysis" className="mt-4">
                {translation.kaufvertragAnalysis ? (
                  <ClauseAnalysis
                    analysis={translation.kaufvertragAnalysis}
                    language={translation.language}
                  />
                ) : (
                  translation.typeAnalysis && (
                    <TypeAnalysis
                      documentType={doc.documentType}
                      typeAnalysis={translation.typeAnalysis}
                    />
                  )
                )}
              </TabsContent>
            )}
          </Tabs>
        </>
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

/** Wraps the document detail page with a route-level error boundary so that
 *  render failures (e.g. unexpected API response shapes) degrade gracefully
 *  without crashing the sidebar or global navigation. */
function DocumentDetailPageWithBoundary() {
  return (
    <ErrorBoundary>
      <DocumentDetailPage />
    </ErrorBoundary>
  )
}

export default DocumentDetailPageWithBoundary
