/**
 * Shared Document
 * Public read-only view of a shared document translation — no auth required.
 * Shows only what the share preview returns: the document type and the first
 * page in German and English. No filename, owner data or AI analyses.
 */

import { useTranslation } from "react-i18next"

import { FEATURES } from "@/common/constants/features"
import { isValidShareId } from "@/common/utils/shareLinks"
import {
  getSharedStatus,
  SharedResultCta,
  SharedResultPage,
  SharedSignupCta,
  useSharedMessageCopy,
} from "@/components/Calculators/Shared"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useSharedDocument } from "@/hooks/queries/useDocumentQueries"
import type { DocumentDetail, TranslatedPage } from "@/models/document"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  shareId: string
}

interface IViewProps {
  document: DocumentDetail
}

interface IPageTextProps {
  heading: string
  text: string
  fallback: string
  testId: string
}

/******************************************************************************
                              Functions
******************************************************************************/

/** Display name of a language code in the UI language ("de" → "German"). */
function languageName(code: string, uiLanguage: string): string {
  try {
    return (
      new Intl.DisplayNames([uiLanguage], { type: "language" }).of(code) ?? code
    )
  } catch {
    return code
  }
}

/******************************************************************************
                              Components
******************************************************************************/

/** One side of the page: the German original or the English translation. */
function PageText(props: Readonly<IPageTextProps>) {
  const { heading, text, fallback, testId } = props
  return (
    <Card data-testid={testId}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {heading}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="max-h-[600px] overflow-y-auto whitespace-pre-wrap break-words text-sm leading-relaxed">
          {text || fallback}
        </p>
      </CardContent>
    </Card>
  )
}

/** Language pair and the first page side by side. */
function SharedDocumentView(props: Readonly<IViewProps>) {
  const { document } = props
  const { t, i18n } = useTranslation("documents")
  const translation = document.translation
  const pages: TranslatedPage[] = translation?.translatedPages ?? []
  const source = languageName(
    translation?.sourceLanguage ?? "de",
    i18n.language,
  )
  const target = languageName(
    translation?.targetLanguage ?? "en",
    i18n.language,
  )
  const page = pages[0]

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p
          className="text-xs text-muted-foreground"
          data-testid="shared-document-language"
        >
          {t("shared.languagePair", { source, target })}
        </p>
        <p
          className="text-xs text-muted-foreground"
          data-testid="shared-document-analysis-language"
        >
          {t(`shared.writtenIn.${translation?.language ?? "en"}`)}
        </p>
      </div>
      {page && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <PageText
            heading={t("shared.original", { language: source })}
            text={page.originalText}
            fallback={t("shared.noOriginalText")}
            testId="shared-document-original"
          />
          <PageText
            heading={t("shared.translation", { language: target })}
            text={page.translatedText}
            fallback={t("shared.noTranslation")}
            testId="shared-document-translation"
          />
        </div>
      )}
      {document.pageCount > pages.length && (
        <p className="text-sm text-muted-foreground">
          {t("shared.previewNote", {
            shown: pages.length,
            count: document.pageCount,
          })}
        </p>
      )}
    </div>
  )
}

/** Shown while documents are switched off. Makes no API call. */
function SharedDocumentUnavailable() {
  const { t } = useTranslation("documents")
  const messages = useSharedMessageCopy("documents")
  return (
    <SharedResultPage
      status="unavailable"
      title={t("types.unknown")}
      kindLabel={t("shared.kind")}
      disclaimerVariant="legal"
      messages={messages}
      cta={<SharedResultCta />}
    />
  )
}

/** Loads the shared document and renders its state. */
function SharedDocumentContent(props: Readonly<IProps>) {
  const { shareId } = props
  const { t } = useTranslation("documents")
  const { t: tDisclaimer } = useTranslation("disclaimer")
  const messages = useSharedMessageCopy("documents")
  const isValidId = isValidShareId(shareId)
  const query = useSharedDocument(isValidId ? shareId : "")
  const { data } = query

  return (
    <SharedResultPage
      status={getSharedStatus(isValidId, query)}
      title={t(`types.${data?.documentType ?? "unknown"}`)}
      kindLabel={t("shared.kind")}
      createdAt={data?.createdAt}
      disclaimerVariant="legal"
      disclaimerNote={tDisclaimer("aiOutput")}
      messages={messages}
      onRetry={() => query.refetch()}
      cta={<SharedSignupCta namespace="documents" />}
    >
      {data && <SharedDocumentView document={data} />}
    </SharedResultPage>
  )
}

/** Default component. Shared document translation page. */
function SharedDocument(props: Readonly<IProps>) {
  const { shareId } = props
  if (!FEATURES.documents) return <SharedDocumentUnavailable />
  return <SharedDocumentContent shareId={shareId} />
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedDocument }
