/**
 * Contract Explainer Page
 * Upload a German Kaufvertrag PDF and receive an AI clause-by-clause analysis
 */

import { Link, useNavigate } from "@tanstack/react-router"
import type { TFunction } from "i18next"
import {
  AlertCircle,
  AlertTriangle,
  Calculator,
  CheckSquare,
  ClipboardPaste,
  Copy,
  FileText,
  Lock,
  RotateCcw,
  Share2,
  Square,
  Trash2,
  Upload,
} from "lucide-react"
import { useCallback, useState } from "react"
import { useTranslation } from "react-i18next"
import { ApiError } from "@/client"
import { DOCUMENT_RETENTION_DAYS } from "@/common/constants/dataRetention"
import { hasPaidAccess } from "@/common/constants/passes"
import { cn } from "@/common/utils"
import {
  formatDate,
  formatMoney,
  formatNumber,
} from "@/common/utils/formatters"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import { PreUploadNotice } from "@/components/Common/PreUploadNotice"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import {
  useAnalyzeContract,
  useAnalyzeContractText,
  useDeleteContractAnalysis,
  useShareContractAnalysis,
} from "@/hooks/mutations"
import useAuth from "@/hooks/useAuth"
import useCustomToast from "@/hooks/useCustomToast"
import type {
  ContractAnalysis,
  NotaryQuestion,
  RiskLevel,
} from "@/models/contract"
import { ClauseCard } from "./ClauseCard"
import { DeleteContractAnalysisDialog } from "./DeleteContractAnalysisDialog"

/******************************************************************************
                              Constants
******************************************************************************/

// Outline badges stay neutral; only a high risk takes the destructive token.
const RISK_BADGE_STYLES: Record<string, string> = {
  high: "text-destructive",
  medium: "",
  low: "",
}

/** Matches the backend limit in api/routes/contracts.py. */
const MAX_CONTRACT_FILE_MB = 20

/** Backend error codes (api/routes/contracts.py) that have their own copy. */
const KNOWN_ERROR_CODES = [
  "analysis_unavailable",
  "analysis_empty",
  "no_text_found",
] as const

type KnownErrorCode = (typeof KNOWN_ERROR_CODES)[number]

const EXPIRY_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "short",
  day: "numeric",
}

type ContractT = TFunction<"contract">

/******************************************************************************
                              Functions
******************************************************************************/

function isKnownErrorCode(code: unknown): code is KnownErrorCode {
  return (KNOWN_ERROR_CODES as readonly unknown[]).includes(code)
}

/**
 * Turn an analyse error into a short, user-safe message. Known error codes
 * get translated copy. Other backend messages exist only in English: English
 * shows them as before, German shows a generic message instead.
 */
function analysisErrorMessage(err: unknown, t: ContractT): string {
  if (!(err instanceof ApiError)) return t("errors.fallback")
  const detail = (err.body as { detail?: unknown } | undefined)?.detail
  if (typeof detail === "string" && detail) {
    return err.status === 429
      ? t("errors.rateLimited", { detail })
      : t("errors.passthrough", { detail })
  }
  return structuredErrorMessage(detail, t) ?? t("errors.fallback")
}

/** Message for a `{ code, message }` error detail, if it has one. */
function structuredErrorMessage(
  detail: unknown,
  t: ContractT,
): string | undefined {
  if (!detail || typeof detail !== "object") return undefined
  const { code, message } = detail as { code?: unknown; message?: unknown }
  if (isKnownErrorCode(code)) return t(`errors.${code}`)
  if (typeof message === "string" && message) {
    return t("errors.passthrough", { detail: message })
  }
  return undefined
}

/** Copy the public share link for an analysis. */
function copyShareLink(shareId: string) {
  const url = `${window.location.origin}/contract-explainer/shared/${shareId}`
  navigator.clipboard.writeText(url)
}

function overallRiskLabel(risk: RiskLevel, t: ContractT): string {
  return t(`results.overallRisk.${risk}`)
}

/******************************************************************************
                              Components
******************************************************************************/

/** Inline error shown next to the analyse control. */
function AnalysisError(props: Readonly<{ error: unknown }>) {
  const { error } = props
  const { t } = useTranslation("contract")
  return (
    <p
      role="alert"
      className="flex items-start gap-2 text-sm text-destructive"
      data-testid="contract-analysis-error"
    >
      <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0 mt-0.5" />
      {analysisErrorMessage(error, t)}
    </p>
  )
}

interface INotaryChecklistProps {
  questions: NotaryQuestion[]
}

/** Interactive notary checklist. */
function NotaryChecklist(props: Readonly<INotaryChecklistProps>) {
  const { questions } = props
  const { t } = useTranslation("contract")
  const [checked, setChecked] = useState<Set<number>>(new Set())

  const toggle = useCallback((i: number) => {
    setChecked((prev) => {
      const next = new Set(prev)
      next.has(i) ? next.delete(i) : next.add(i)
      return next
    })
  }, [])

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">
          {t("checklist.title")}
          <Badge variant="outline" className="ml-2 text-xs">
            {checked.size}/{questions.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {questions.map((q, i) => (
          <button
            key={i}
            type="button"
            className="flex items-start gap-2 cursor-pointer w-full text-left"
            onClick={() => toggle(i)}
          >
            {checked.has(i) ? (
              <CheckSquare className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
            ) : (
              <Square className="h-4 w-4 shrink-0 mt-0.5 text-muted-foreground" />
            )}
            <div className="flex-1 min-w-0">
              <p
                className={cn(
                  "text-sm",
                  checked.has(i) && "line-through text-muted-foreground",
                )}
              >
                {q.question}
              </p>
              <div className="flex gap-1.5 mt-0.5 flex-wrap">
                <Badge variant="outline" className="text-xs">
                  {t(`checklist.priority.${q.priority}`, {
                    defaultValue: q.priority,
                  })}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  {q.relatedClause}
                </span>
              </div>
            </div>
          </button>
        ))}
      </CardContent>
    </Card>
  )
}

interface IUpgradeCtaProps {
  hiddenCount: number
}

/** Pass CTA shown when clauses are truncated. */
function UpgradeCta(props: Readonly<IUpgradeCtaProps>) {
  const { hiddenCount } = props
  const { t } = useTranslation("contract")
  const navigate = useNavigate()

  return (
    <div className="relative">
      {/* Blur overlay */}
      <div className="absolute inset-0 z-10 bg-background/80 backdrop-blur-sm rounded-lg flex flex-col items-center justify-center gap-3 text-center px-4">
        <Lock className="h-5 w-5 text-primary" />
        <p className="text-sm font-medium">
          {t("upgrade.more", { count: hiddenCount })}
        </p>
        <p className="text-xs text-muted-foreground max-w-xs">
          {t("upgrade.body")}
        </p>
        <Button
          size="sm"
          onClick={() => navigate({ to: "/settings", search: { tab: "plan" } })}
        >
          {t("upgrade.cta")}
        </Button>
      </div>
      {/* Blurred placeholder clause */}
      <div className="min-h-52 rounded-lg border p-4 blur-sm select-none pointer-events-none">
        <div className="h-4 bg-muted rounded w-3/4 mb-2" />
        <div className="h-3 bg-muted rounded w-full mb-1" />
        <div className="h-3 bg-muted rounded w-5/6" />
      </div>
    </div>
  )
}

interface IShareButtonProps {
  analysis: ContractAnalysis
}

/** Share button — generates link and copies it. */
function ShareButton(props: Readonly<IShareButtonProps>) {
  const { analysis } = props
  const { t } = useTranslation("contract")
  const { showSuccessToast } = useCustomToast()
  const { mutate: share, isPending } = useShareContractAnalysis(analysis.id)

  function handleShare() {
    if (analysis.shareId) {
      copyShareLink(analysis.shareId)
      showSuccessToast(t("share.copied"))
      return
    }
    share(undefined, {
      onSuccess: (updated) => {
        if (updated.shareId) {
          copyShareLink(updated.shareId)
          showSuccessToast(t("share.copied"))
        }
      },
    })
  }

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleShare}
      disabled={isPending}
    >
      {analysis.shareId ? (
        <Copy className="h-4 w-4 mr-1.5" />
      ) : (
        <Share2 className="h-4 w-4 mr-1.5" />
      )}
      {analysis.shareId ? t("share.copy") : t("share.share")}
    </Button>
  )
}

interface IDeleteButtonProps {
  analysisId: string
  onDeleted: () => void
}

/** Delete button — confirms, then permanently deletes the analysis. */
function DeleteAnalysisButton(props: Readonly<IDeleteButtonProps>) {
  const { analysisId, onDeleted } = props
  const { t } = useTranslation("contract")
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const { mutate: deleteAnalysis, isPending } = useDeleteContractAnalysis()

  function handleConfirm() {
    deleteAnalysis(analysisId, {
      onSuccess: () => {
        setIsDialogOpen(false)
        onDeleted()
      },
    })
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setIsDialogOpen(true)}
        disabled={isPending}
      >
        <Trash2 className="h-4 w-4 mr-1.5" />
        {t("delete.button")}
      </Button>
      <DeleteContractAnalysisDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onConfirm={handleConfirm}
        isPending={isPending}
      />
    </>
  )
}

interface IResultsProps {
  analysis: ContractAnalysis
  isPremium: boolean
  onDeleted: () => void
}

/** Renders the full analysis results. */
function AnalysisResults(props: Readonly<IResultsProps>) {
  const { analysis, isPremium, onDeleted } = props
  const { t } = useTranslation("contract")
  const { t: tDisclaimer } = useTranslation("disclaimer")

  const clauses = analysis.analyzedClauses ?? []
  const checklist = analysis.notaryChecklist ?? []
  const hiddenCount = analysis.clauseCount - clauses.length
  // Older saved analyses can be empty when the AI service failed.
  const isEmpty = analysis.clauseCount === 0 && clauses.length === 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-semibold">{analysis.filename}</h2>
          {!isEmpty && (
            <p className="text-sm text-muted-foreground">
              {t("results.clausesAnalyzed", { count: analysis.clauseCount })}
            </p>
          )}
          <p className="text-xs text-muted-foreground mt-1">
            {t("results.autoDelete", {
              date: formatDate(analysis.expiresAt, EXPIRY_DATE_FORMAT),
            })}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {analysis.overallRiskAssessment && (
            <Badge
              variant="outline"
              className={cn(
                "text-xs",
                RISK_BADGE_STYLES[analysis.overallRiskAssessment],
              )}
            >
              {overallRiskLabel(analysis.overallRiskAssessment, t)}
            </Badge>
          )}
          <ShareButton analysis={analysis} />
          <DeleteAnalysisButton
            analysisId={analysis.id}
            onDeleted={onDeleted}
          />
        </div>
      </div>

      <LegalDisclaimer variant="legal">
        {tDisclaimer("aiOutput")}
      </LegalDisclaimer>

      {/* Summary */}
      {analysis.summary && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t("results.summary")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {analysis.summary}
            </p>
            {isPremium && analysis.overallRiskExplanation && (
              <>
                <Separator className="my-3" />
                <div className="flex items-start gap-2 text-sm text-muted-foreground">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                  <p>{analysis.overallRiskExplanation}</p>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Evaluate this property CTA */}
      {analysis.purchasePrice != null && analysis.purchasePrice > 0 && (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-4 text-center sm:flex-row sm:text-left">
            <Calculator
              aria-hidden="true"
              className="h-5 w-5 shrink-0 text-primary"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">
                {t("results.priceDetected", {
                  price: formatMoney(analysis.purchasePrice),
                })}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("results.priceHint")}
              </p>
            </div>
            <Button asChild size="sm" className="shrink-0">
              <Link
                to="/calculators"
                search={{
                  tab: "property-evaluation",
                  purchasePrice: analysis.purchasePrice,
                }}
              >
                {t("results.evaluate")}
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Clauses */}
      {isEmpty ? (
        <div
          className="flex items-start gap-2 text-sm text-muted-foreground"
          data-testid="contract-analysis-empty"
        >
          <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0 mt-0.5" />
          <p>{t("results.empty")}</p>
        </div>
      ) : (
        <div>
          <h3 className="text-sm font-medium mb-3 text-muted-foreground uppercase tracking-wide">
            {t("results.clauses")}
          </h3>
          <div className="space-y-3">
            {clauses.map((clause, i) => (
              <ClauseCard
                key={`${clause.sectionName}-${clause.originalText.slice(0, 48)}`}
                clause={clause}
                index={i}
                language={analysis.language ?? "en"}
              />
            ))}
            {analysis.isTruncated && <UpgradeCta hiddenCount={hiddenCount} />}
          </div>
        </div>
      )}

      {/* Notary checklist (premium only) */}
      {isPremium && checklist.length > 0 && (
        <NotaryChecklist questions={checklist} />
      )}

      {!isPremium && (
        <Card>
          <CardContent className="pt-4 flex items-center gap-3">
            <Lock className="h-5 w-5 text-primary shrink-0" />
            <p className="text-sm text-muted-foreground">
              {t("results.passNotice")}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

interface IUploadProps {
  onAnalyzed: (analysis: ContractAnalysis) => void
}

/** Shared pulsing loading indicator shown while AI analysis is in progress. */
function AnalyzingIndicator(props: Readonly<{ subtitle: string }>) {
  const { subtitle } = props
  const { t } = useTranslation("contract")
  return (
    <div className="border-2 border-dashed border-muted rounded-xl p-10 text-center space-y-3">
      <FileText
        aria-hidden="true"
        className="mx-auto h-5 w-5 animate-pulse text-primary"
      />
      <p className="text-sm font-medium">{t("analyzing.title")}</p>
      <p className="text-xs text-muted-foreground">{subtitle}</p>
    </div>
  )
}

/** File upload form with drag-and-drop. */
function UploadForm(props: Readonly<IUploadProps>) {
  const { onAnalyzed } = props
  const { t } = useTranslation("contract")
  const { mutate: analyze, isPending, error } = useAnalyzeContract()
  const [isDragging, setIsDragging] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  // Kept after a failure so the user can retry without choosing it again.
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  function processFile(file: File) {
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setFileError(t("upload.onlyPdf"))
      return
    }
    if (file.size > MAX_CONTRACT_FILE_MB * 1024 * 1024) {
      setFileError(t("upload.tooLarge", { mb: MAX_CONTRACT_FILE_MB }))
      return
    }
    setFileError(null)
    setSelectedFile(file)
    analyze(file, { onSuccess: onAnalyzed })
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    // Clear the input so choosing the same file again still fires onChange.
    e.target.value = ""
    if (file) processFile(file)
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) processFile(file)
  }

  if (isPending) {
    return <AnalyzingIndicator subtitle={t("analyzing.subtitleLarge")} />
  }

  return (
    <div className="space-y-3">
      <label
        className={cn(
          "block border-2 border-dashed rounded-xl p-10 text-center transition-colors cursor-pointer",
          isDragging
            ? "border-primary"
            : "border-muted hover:border-muted-foreground/50",
        )}
        onDragOver={(e) => {
          e.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        <input
          type="file"
          accept=".pdf"
          className="hidden"
          onChange={handleFileChange}
        />
        <div className="space-y-3">
          <Upload aria-hidden="true" className="mx-auto h-5 w-5 text-primary" />
          <p className="text-sm font-medium">{t("upload.drop")}</p>
          <p className="text-xs text-muted-foreground">
            {t("upload.browse", { mb: MAX_CONTRACT_FILE_MB })}
          </p>
        </div>
      </label>
      {fileError && (
        <p
          role="alert"
          className="flex items-center gap-2 text-sm text-destructive"
          data-testid="contract-file-error"
        >
          <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
          {fileError}
        </p>
      )}
      {error && (
        <div className="space-y-2">
          <AnalysisError error={error} />
          {selectedFile && (
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <p className="text-xs text-muted-foreground truncate">
                {selectedFile.name}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => processFile(selectedFile)}
              >
                <RotateCcw aria-hidden="true" className="h-4 w-4 mr-1.5" />
                {t("upload.tryAgain")}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** Paste text form for pasting raw contract text. */
function PasteForm(props: Readonly<IUploadProps>) {
  const { onAnalyzed } = props
  const { t } = useTranslation("contract")
  const { mutate: analyzeText, isPending, error } = useAnalyzeContractText()
  const [text, setText] = useState("")

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    analyzeText(text, { onSuccess: onAnalyzed })
  }

  if (isPending) {
    return <AnalyzingIndicator subtitle={t("analyzing.subtitle")} />
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Textarea
        placeholder={t("paste.placeholder")}
        className="min-h-[240px] resize-y font-mono text-sm"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {text.length > 0
            ? t("paste.characters", { n: formatNumber(text.length) })
            : t("paste.empty")}
        </p>
        <Button type="submit" disabled={!text.trim()}>
          <ClipboardPaste className="h-4 w-4 mr-1.5" />
          {t("paste.submit")}
        </Button>
      </div>
      {error && <AnalysisError error={error} />}
    </form>
  )
}

/** Default component. Contract Explainer main page. */
function ContractExplainerPage() {
  const { user } = useAuth()
  const { t } = useTranslation("contract")
  const [analysis, setAnalysis] = useState<ContractAnalysis | null>(null)

  const isPremium = hasPaidAccess(user)

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold">{t("header.title")}</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {t("header.description")}
        </p>
      </div>

      {!isPremium && !analysis && (
        <Card>
          <CardContent className="pt-4 flex items-center gap-3">
            <Lock className="h-5 w-5 text-primary shrink-0" />
            <p className="text-sm">
              <span className="font-medium">{t("freeNotice.label")}</span>
              <span className="text-muted-foreground">
                {t("freeNotice.body")}
              </span>
            </p>
          </CardContent>
        </Card>
      )}

      {/* Input tabs or results */}
      {!analysis ? (
        <Tabs defaultValue="upload">
          <TabsList className="mb-4">
            <TabsTrigger value="upload" className="gap-1.5">
              <Upload className="h-4 w-4" />
              {t("tabs.upload")}
            </TabsTrigger>
            <TabsTrigger value="paste" className="gap-1.5">
              <ClipboardPaste className="h-4 w-4" />
              {t("tabs.paste")}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="upload">
            <UploadForm onAnalyzed={setAnalysis} />
          </TabsContent>
          <TabsContent value="paste">
            <PasteForm onAnalyzed={setAnalysis} />
          </TabsContent>
          <PreUploadNotice
            className="mt-4"
            retentionNotice={t("notices.retention", {
              days: DOCUMENT_RETENTION_DAYS,
            })}
          />
        </Tabs>
      ) : (
        <>
          <Button variant="ghost" size="sm" onClick={() => setAnalysis(null)}>
            {t("results.analyzeAnother")}
          </Button>
          <AnalysisResults
            analysis={analysis}
            isPremium={isPremium}
            onDeleted={() => setAnalysis(null)}
          />
        </>
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ContractExplainerPage }
