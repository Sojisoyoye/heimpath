/**
 * Clause Highlights Component
 * Detected clauses grouped by type with risk level badges, coloured
 * left-border indicators, expandable risk explanations, confidence indicators,
 * and a summary banner.
 */

import { AlertTriangle, ChevronDown, ChevronUp, HelpCircle } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"

import { cn } from "@/common/utils"
import { formatRate } from "@/common/utils/formatters"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import type { DetectedClause } from "@/models/document"
import { riskBadgeLabel } from "./labels"

interface IProps {
  clauses: DetectedClause[]
}

/******************************************************************************
                              Constants
******************************************************************************/

const CLAUSE_TYPES = [
  "purchase_price",
  "deadline",
  "warranty_exclusion",
  "special_condition",
  "financial_term",
] as const

type ClauseType = (typeof CLAUSE_TYPES)[number]

// Outline badges stay neutral; only a high risk takes the destructive token.
const RISK_BADGE_STYLES: Record<string, string> = {
  high: "text-destructive",
  medium: "",
  low: "",
}

/******************************************************************************
                              Functions
******************************************************************************/

/** Group clauses by their clause type. */
function groupByType(
  clauses: DetectedClause[],
): Record<string, DetectedClause[]> {
  const groups: Record<string, DetectedClause[]> = {}
  for (const clause of clauses) {
    const key = clause.clauseType
    if (!groups[key]) groups[key] = []
    groups[key].push(clause)
  }
  return groups
}

function isClauseType(value: string): value is ClauseType {
  return (CLAUSE_TYPES as readonly string[]).includes(value)
}

/** Build a stable key for a clause item within its type group. */
function clauseKey(clause: DetectedClause): string {
  return `${clause.clauseType}-${clause.pageNumber}-${clause.originalText.slice(0, 20)}`
}

/******************************************************************************
                              Components
******************************************************************************/

interface IRiskSummaryProps {
  clauses: DetectedClause[]
}

/** Banner summarising high/medium risk counts and low-confidence clause count. */
function RiskSummaryBanner(props: Readonly<IRiskSummaryProps>) {
  const { clauses } = props
  const { t } = useTranslation("documents")
  const { highCount, mediumCount, lowConfidenceCount } = clauses.reduce(
    (acc, c) => {
      if (c.riskLevel === "high") acc.highCount++
      else if (c.riskLevel === "medium") acc.mediumCount++
      if (c.confidenceLevel === "low") acc.lowConfidenceCount++
      return acc
    },
    { highCount: 0, mediumCount: 0, lowConfidenceCount: 0 },
  )

  if (highCount === 0 && mediumCount === 0 && lowConfidenceCount === 0)
    return null

  const showRisk = highCount > 0 || mediumCount > 0
  const showConfidence = lowConfidenceCount > 0

  return (
    <div className={showRisk && showConfidence ? "space-y-2" : undefined}>
      {showRisk && (
        <div className="flex items-center gap-2">
          <AlertTriangle
            className={cn(
              "h-4 w-4 shrink-0",
              highCount > 0 ? "text-destructive" : "text-primary",
            )}
          />
          <p className="text-sm">
            {highCount > 0 && (
              <span className="font-semibold text-destructive">
                {t("clauses.highRisk", { count: highCount })}
              </span>
            )}
            {highCount > 0 && mediumCount > 0 && (
              <span className="text-muted-foreground"> · </span>
            )}
            {mediumCount > 0 && (
              <span>{t("clauses.needAttention", { count: mediumCount })}</span>
            )}
          </p>
        </div>
      )}
      {showConfidence && (
        <div className="flex items-center gap-2">
          <HelpCircle className="h-4 w-4 shrink-0 text-primary" />
          <p className="text-sm">
            <span className="font-semibold">
              {t("clauses.complex", { count: lowConfidenceCount })}
            </span>
            {" — "}
            {t("clauses.complexAdvice")}
          </p>
        </div>
      )}
    </div>
  )
}

interface IConfidenceBadgeProps {
  confidenceLevel: "high" | "medium" | "low"
  confidenceScore: number
}

/** Inline confidence indicator shown beside the translation text. */
function ConfidenceBadge(props: Readonly<IConfidenceBadgeProps>) {
  const { confidenceLevel, confidenceScore } = props
  const { t } = useTranslation("documents")

  if (confidenceLevel === "high") return null

  const confidence = (
    <span className="block text-muted-foreground mt-0.5">
      {t("clauses.scoreLabel", { score: formatRate(confidenceScore) })}
    </span>
  )

  if (confidenceLevel === "medium") {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="inline-flex items-center gap-0.5 text-xs italic text-muted-foreground cursor-help">
            <HelpCircle className="h-3 w-3" />
            <span aria-hidden="true">~</span>
          </span>
        </TooltipTrigger>
        <TooltipContent className="max-w-56 text-xs" side="top">
          {t("clauses.mayVary")}
          {confidence}
        </TooltipContent>
      </Tooltip>
    )
  }

  // low confidence
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground cursor-help">
          <AlertTriangle className="h-3 w-3 shrink-0" />
          {t("clauses.complexLabel")}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-56 text-xs" side="top">
        {t("clauses.complexTooltip")}
        {confidence}
      </TooltipContent>
    </Tooltip>
  )
}

interface IClauseItemProps {
  clause: DetectedClause
}

/** Single plain bordered clause card with an expandable risk reason. */
function ClauseItem(props: Readonly<IClauseItemProps>) {
  const { clause } = props
  const { t } = useTranslation("documents")
  const [expanded, setExpanded] = useState(false)
  const hasReason = clause.riskReason.trim().length > 0

  return (
    <div className="rounded-md border p-3 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {t("pageNumber", { page: clause.pageNumber })}
        </p>
        <div className="flex items-center gap-1 shrink-0">
          <Badge
            variant="outline"
            className={cn("text-xs", RISK_BADGE_STYLES[clause.riskLevel])}
          >
            {riskBadgeLabel(t, clause.riskLevel)}
          </Badge>
          {hasReason && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
              aria-expanded={expanded}
              aria-label={
                expanded
                  ? t("clauses.hideExplanation")
                  : t("clauses.showExplanation")
              }
            >
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
        <div>
          <p className="text-xs text-muted-foreground mb-1">
            {t("clauses.original")}
          </p>
          <p className="text-sm">{clause.originalText}</p>
        </div>
        {clause.translatedText && (
          <div>
            <div className="flex items-center gap-1 mb-1">
              <p className="text-xs text-muted-foreground">
                {t("clauses.translation")}
              </p>
              <ConfidenceBadge
                confidenceLevel={clause.confidenceLevel}
                confidenceScore={clause.confidenceScore}
              />
            </div>
            <p className="text-sm">{clause.translatedText}</p>
          </div>
        )}
      </div>
      {expanded && hasReason && (
        <div className="border-t pt-2">
          <p className="text-xs font-medium text-muted-foreground mb-0.5">
            {t("clauses.whyRisk")}
          </p>
          <p className="text-xs">{clause.riskReason}</p>
        </div>
      )}
    </div>
  )
}

/** Default component. Grouped clause highlights with risk and confidence summary. */
function ClauseHighlights(props: Readonly<IProps>) {
  const { clauses } = props
  const { t } = useTranslation("documents")

  if (!clauses.length) {
    return (
      <div className="text-center text-sm text-muted-foreground py-4">
        {t("clauses.none")}
      </div>
    )
  }

  const grouped = groupByType(clauses)

  return (
    <TooltipProvider>
      <div className="space-y-4">
        <RiskSummaryBanner clauses={clauses} />
        {Object.entries(grouped).map(([type, items]) => (
          <Card key={type}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">
                {isClauseType(type) ? t(`clauses.types.${type}`) : type}
                <Badge variant="outline" className="ml-2 text-xs">
                  {items.length}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {items.map((clause) => (
                <ClauseItem key={clauseKey(clause)} clause={clause} />
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </TooltipProvider>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ClauseHighlights }
