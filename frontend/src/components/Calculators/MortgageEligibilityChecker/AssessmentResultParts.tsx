/**
 * Assessment Result Parts
 * Read-only building blocks of a financing assessment result, shared by the
 * Detailed Assessment and the public shared-assessment page.
 */

import { AlertTriangle, CheckCircle2, FileText } from "lucide-react"
import type { ElementType } from "react"

import { cn } from "@/common/utils"

/******************************************************************************
                              Types
******************************************************************************/

export interface IAssessmentScores {
  employmentScore: number
  incomeRatioScore: number
  downPaymentScore: number
  schufaScore: number
  residencyScore: number
  yearsBonusScore: number
}

export interface ILoanEstimates {
  maxLoanEstimate: number
  recommendedDownPaymentPercent: number
  expectedRateMin: number
  expectedRateMax: number
  ltvRatio: number
}

/******************************************************************************
                              Constants
******************************************************************************/

const CURRENCY_FORMATTER = new Intl.NumberFormat("de-DE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
})

const LIKELIHOOD_COLORS: Record<string, string> = {
  High: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  Good: "bg-lime-100 text-lime-800 dark:bg-lime-900/30 dark:text-lime-400",
  Moderate:
    "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400",
  Low: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
  "Very Low": "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
}

const SCORE_BAR_COLORS: Record<string, string> = {
  high: "bg-green-500",
  medium: "bg-amber-500",
  low: "bg-red-500",
}

/** Score rows with their maximum points, in display order. */
const SCORE_ROWS: ReadonlyArray<{
  key: keyof IAssessmentScores
  label: string
  maxScore: number
}> = [
  { key: "employmentScore", label: "Employment Type", maxScore: 20 },
  { key: "incomeRatioScore", label: "Debt-to-Income", maxScore: 20 },
  { key: "downPaymentScore", label: "Down Payment", maxScore: 20 },
  { key: "schufaScore", label: "SCHUFA Rating", maxScore: 15 },
  { key: "residencyScore", label: "Residency Status", maxScore: 15 },
  { key: "yearsBonusScore", label: "Employment Tenure", maxScore: 10 },
]

/******************************************************************************
                              Components
******************************************************************************/

/** Total score with its likelihood label. */
function LikelihoodBadge(props: {
  score: number
  label: string
  size?: "sm" | "md"
}) {
  const { score, label, size = "md" } = props
  const colorClass = LIKELIHOOD_COLORS[label] || LIKELIHOOD_COLORS.Moderate

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full font-semibold",
        colorClass,
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm",
      )}
    >
      {score.toFixed(1)}/100 {label}
    </span>
  )
}

/** Single score row with a progress bar. */
function ScoreBar(props: { label: string; score: number; maxScore: number }) {
  const { label, score, maxScore } = props
  const pct = maxScore > 0 ? (score / maxScore) * 100 : 0
  const barColor =
    pct >= 70
      ? SCORE_BAR_COLORS.high
      : pct >= 40
        ? SCORE_BAR_COLORS.medium
        : SCORE_BAR_COLORS.low

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="font-medium">
          {score}/{maxScore}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full transition-all", barColor)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

/** All six score rows. */
function ScoreBreakdown(props: { scores: IAssessmentScores }) {
  const { scores } = props

  return (
    <div className="space-y-3">
      <h4 className="text-sm font-medium">Score Breakdown</h4>
      {SCORE_ROWS.map((row) => (
        <ScoreBar
          key={row.key}
          label={row.label}
          score={scores[row.key]}
          maxScore={row.maxScore}
        />
      ))}
    </div>
  )
}

/** Single labelled estimate tile. */
function EstimateTile(props: { label: string; value: string }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-sm text-muted-foreground">{props.label}</p>
      <p className="text-xl font-bold">{props.value}</p>
    </div>
  )
}

/** Max loan, down payment, rate range and LTV tiles. */
function LoanEstimates(props: { estimates: ILoanEstimates }) {
  const { estimates } = props

  return (
    <div className="space-y-3">
      <h4 className="text-sm font-medium">Loan Estimates</h4>
      <div className="grid gap-3 sm:grid-cols-2">
        <EstimateTile
          label="Max Loan Estimate"
          value={CURRENCY_FORMATTER.format(estimates.maxLoanEstimate)}
        />
        <EstimateTile
          label="Recommended Down Payment"
          value={`${estimates.recommendedDownPaymentPercent}%`}
        />
        <EstimateTile
          label="Expected Rate Range"
          value={`${estimates.expectedRateMin}% – ${estimates.expectedRateMax}%`}
        />
        <EstimateTile
          label="Loan-to-Value Ratio"
          value={`${(estimates.ltvRatio * 100).toFixed(1)}%`}
        />
      </div>
    </div>
  )
}

/** Headed bullet list; renders nothing when empty. */
function AdvisoryList(props: {
  title: string
  items: string[]
  icon: ElementType
  headingIconClass: string
  itemIconClass: string
}) {
  const { title, items, icon: Icon, headingIconClass, itemIconClass } = props
  if (items.length === 0) return null

  return (
    <div className="space-y-2">
      <h4 className="flex items-center gap-2 text-sm font-medium">
        <Icon aria-hidden="true" className={cn("h-4 w-4", headingIconClass)} />
        {title}
      </h4>
      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2 text-sm">
            <Icon
              aria-hidden="true"
              className={cn("mt-0.5 h-4 w-4 shrink-0", itemIconClass)}
            />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Strengths and areas for improvement. */
function StrengthsAndImprovements(props: {
  strengths: string[]
  improvements: string[]
}) {
  return (
    <>
      <AdvisoryList
        title="Strengths"
        items={props.strengths}
        icon={CheckCircle2}
        headingIconClass="text-green-600"
        itemIconClass="text-green-500"
      />
      <AdvisoryList
        title="Areas for Improvement"
        items={props.improvements}
        icon={AlertTriangle}
        headingIconClass="text-amber-600"
        itemIconClass="text-amber-500"
      />
    </>
  )
}

/** Documents a lender will ask for. */
function DocumentChecklist(props: { items: string[] }) {
  return (
    <AdvisoryList
      title="Document Checklist"
      items={props.items}
      icon={FileText}
      headingIconClass=""
      itemIconClass="text-muted-foreground"
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export {
  DocumentChecklist,
  LikelihoodBadge,
  LoanEstimates,
  ScoreBreakdown,
  StrengthsAndImprovements,
}
