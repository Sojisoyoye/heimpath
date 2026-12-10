/**
 * Contract Explainer Page
 * Upload a German Kaufvertrag PDF and receive an AI clause-by-clause analysis
 */

import { Link, useNavigate } from "@tanstack/react-router"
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
import { ApiError } from "@/client"
import {
  CONTRACT_ANALYSIS_RETENTION_NOTICE,
  formatAutoDeleteLabel,
} from "@/common/constants/dataRetention"
import { AI_OUTPUT_NOTICE } from "@/common/constants/legalDisclaimer"
import { hasPaidAccess } from "@/common/constants/passes"
import { cn } from "@/common/utils"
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
import type { ContractAnalysis, NotaryQuestion } from "@/models/contract"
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

const ANALYSIS_ERROR_FALLBACK =
  "The analysis didn't finish. Nothing was saved. Please try again."

/******************************************************************************
                              Functions
******************************************************************************/

/** Turn an analyse error into a short, user-safe message. */
function analysisErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    const detail = (err.body as { detail?: unknown } | undefined)?.detail
    if (typeof detail === "string" && detail) return detail
    if (detail && typeof detail === "object" && "message" in detail) {
      const { message } = detail as { message?: unknown }
      if (typeof message === "string" && message) return message
    }
  }
  return ANALYSIS_ERROR_FALLBACK
}

/******************************************************************************
                              Components
******************************************************************************/

/** Inline error shown next to the analyse control. */
function AnalysisError(props: Readonly<{ error: unknown }>) {
  const { error } = props
  return (
    <p
      role="alert"
      className="flex items-start gap-2 text-sm text-destructive"
      data-testid="contract-analysis-error"
    >
      <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0 mt-0.5" />
      {analysisErrorMessage(error)}
    </p>
  )
}

interface INotaryChecklistProps {
  questions: NotaryQuestion[]
}

/** Interactive notary checklist. */
function NotaryChecklist(props: Readonly<INotaryChecklistProps>) {
  const { questions } = props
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
          What to Ask Your Notary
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
                  {q.priority}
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
  const navigate = useNavigate()

  return (
    <div className="relative">
      {/* Blur overlay */}
      <div className="absolute inset-0 z-10 bg-background/80 backdrop-blur-sm rounded-lg flex flex-col items-center justify-center gap-3 text-center px-4">
        <Lock className="h-5 w-5 text-primary" />
        <p className="text-sm font-medium">
          {hiddenCount} more clause{hiddenCount !== 1 ? "s" : ""} available with
          the HeimPath Pass
        </p>
        <p className="text-xs text-muted-foreground max-w-xs">
          Get the pass to see the full analysis, notary checklist, and detailed
          risk explanations for all clauses.
        </p>
        <Button
          size="sm"
          onClick={() => navigate({ to: "/settings", search: { tab: "plan" } })}
        >
          Get the HeimPath Pass
        </Button>
      </div>
      {/* Blurred placeholder clause */}
      <div className="rounded-lg border p-4 blur-sm select-none pointer-events-none">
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
  const { showSuccessToast } = useCustomToast()
  const { mutate: share, isPending } = useShareContractAnalysis(analysis.id)

  function handleShare() {
    if (analysis.shareId) {
      const url = `${window.location.origin}/contract-explainer/shared/${analysis.shareId}`
      navigator.clipboard.writeText(url)
      showSuccessToast("Link copied to clipboard!")
      return
    }
    share(undefined, {
      onSuccess: (updated) => {
        if (updated.shareId) {
          const url = `${window.location.origin}/contract-explainer/shared/${updated.shareId}`
          navigator.clipboard.writeText(url)
          showSuccessToast("Link copied to clipboard!")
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
      {analysis.shareId ? "Copy Link" : "Share"}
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
        Delete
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
              {analysis.clauseCount} clause
              {analysis.clauseCount !== 1 ? "s" : ""} analyzed
            </p>
          )}
          <p className="text-xs text-muted-foreground mt-1">
            {formatAutoDeleteLabel(analysis.expiresAt)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {analysis.overallRiskAssessment && (
            <Badge
              variant="outline"
              className={cn(
                "text-xs",
                RISK_BADGE_STYLES[analysis.overallRiskAssessment],
              )}
            >
              Overall:{" "}
              {analysis.overallRiskAssessment.charAt(0).toUpperCase() +
                analysis.overallRiskAssessment.slice(1)}{" "}
              Risk
            </Badge>
          )}
          <ShareButton analysis={analysis} />
          <DeleteAnalysisButton
            analysisId={analysis.id}
            onDeleted={onDeleted}
          />
        </div>
      </div>

      <LegalDisclaimer variant="legal">{AI_OUTPUT_NOTICE}</LegalDisclaimer>

      {/* Summary */}
      {analysis.summary && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Summary</CardTitle>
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
                Purchase price detected: €
                {analysis.purchasePrice.toLocaleString("de-DE")}
              </p>
              <p className="text-xs text-muted-foreground">
                See this property's monthly cashflow and yield.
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
                Evaluate this property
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
          <p>
            This analysis has no clauses. The analysis service may have failed;
            run it again.
          </p>
        </div>
      ) : (
        <div>
          <h3 className="text-sm font-medium mb-3 text-muted-foreground uppercase tracking-wide">
            Clauses
          </h3>
          <div className="space-y-3">
            {clauses.map((clause, i) => (
              <ClauseCard key={i} clause={clause} index={i} />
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
              Get the HeimPath Pass to unlock the notary checklist and all
              clause explanations.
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
  return (
    <div className="border-2 border-dashed border-muted rounded-xl p-10 text-center space-y-3">
      <FileText
        aria-hidden="true"
        className="mx-auto h-5 w-5 animate-pulse text-primary"
      />
      <p className="text-sm font-medium">Analyzing your contract with AI…</p>
      <p className="text-xs text-muted-foreground">{subtitle}</p>
    </div>
  )
}

/** File upload form with drag-and-drop. */
function UploadForm(props: Readonly<IUploadProps>) {
  const { onAnalyzed } = props
  const { mutate: analyze, isPending, error } = useAnalyzeContract()
  const [isDragging, setIsDragging] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  // Kept after a failure so the user can retry without choosing it again.
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  function processFile(file: File) {
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setFileError("Only PDF files can be analysed. Choose a .pdf file.")
      return
    }
    if (file.size > MAX_CONTRACT_FILE_MB * 1024 * 1024) {
      setFileError(
        `This file is larger than ${MAX_CONTRACT_FILE_MB} MB. Choose a smaller PDF or paste the text instead.`,
      )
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
    return (
      <AnalyzingIndicator subtitle="This may take up to 60 seconds for large contracts." />
    )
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
          <p className="text-sm font-medium">Drop your Kaufvertrag PDF here</p>
          <p className="text-xs text-muted-foreground">
            or click to browse — PDF only, max {MAX_CONTRACT_FILE_MB} MB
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
                Try again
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
  const { mutate: analyzeText, isPending, error } = useAnalyzeContractText()
  const [text, setText] = useState("")

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    analyzeText(text, { onSuccess: onAnalyzed })
  }

  if (isPending) {
    return <AnalyzingIndicator subtitle="This may take up to 60 seconds." />
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Textarea
        placeholder="Paste the German Kaufvertrag text here…"
        className="min-h-[240px] resize-y font-mono text-sm"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {text.length > 0
            ? `${text.length.toLocaleString()} characters`
            : "Paste contract text above"}
        </p>
        <Button type="submit" disabled={!text.trim()}>
          <ClipboardPaste className="h-4 w-4 mr-1.5" />
          Analyze text
        </Button>
      </div>
      {error && <AnalysisError error={error} />}
    </form>
  )
}

/** Default component. Contract Explainer main page. */
function ContractExplainerPage() {
  const { user } = useAuth()
  const [analysis, setAnalysis] = useState<ContractAnalysis | null>(null)

  const isPremium = hasPaidAccess(user)

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold">Contract Explainer</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Upload a German Kaufvertrag (purchase contract) PDF and receive a
          clause-by-clause plain-English analysis with risk ratings.
        </p>
      </div>

      {!isPremium && !analysis && (
        <Card>
          <CardContent className="pt-4 flex items-center gap-3">
            <Lock className="h-5 w-5 text-primary shrink-0" />
            <p className="text-sm">
              <span className="font-medium">Without a pass: </span>
              <span className="text-muted-foreground">
                You can analyze a contract, but only the first 3 clauses are
                visible. Get the HeimPath Pass for the full analysis.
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
              Upload PDF
            </TabsTrigger>
            <TabsTrigger value="paste" className="gap-1.5">
              <ClipboardPaste className="h-4 w-4" />
              Paste text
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
            retentionNotice={CONTRACT_ANALYSIS_RETENTION_NOTICE}
          />
        </Tabs>
      ) : (
        <>
          <Button variant="ghost" size="sm" onClick={() => setAnalysis(null)}>
            ← Analyze another contract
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
