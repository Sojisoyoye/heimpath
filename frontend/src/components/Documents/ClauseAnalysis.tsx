/**
 * Clause Analysis Component
 * AI-analyzed Kaufvertrag clauses with risk ratings, explanations, and notary checklist
 */

import {
  AlertTriangle,
  Bot,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Square,
} from "lucide-react"
import { useCallback, useState } from "react"
import { useTranslation } from "react-i18next"
import { cn } from "@/common/utils"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type {
  KaufvertragAnalysis,
  NotaryQuestion as NotaryQuestionModel,
} from "@/models/document"
import { levelLabel, riskBadgeLabel } from "./labels"

interface IProps {
  analysis: KaufvertragAnalysis
  /** Language the analysis was written in; older results are English. */
  language?: "en" | "de"
}

/******************************************************************************
                              Constants
******************************************************************************/

// Outline badges stay neutral; only a high risk takes the destructive token.
const RISK_LEVEL_STYLES: Record<string, string> = {
  high: "text-destructive",
  medium: "",
  low: "",
}

/******************************************************************************
                              Components
******************************************************************************/

interface INotaryChecklistProps {
  questions: NotaryQuestionModel[]
}

/** Notary checklist with interactive checkboxes. */
function NotaryChecklist(props: Readonly<INotaryChecklistProps>) {
  const { questions } = props
  const { t } = useTranslation("documents")
  const [checkedQuestions, setCheckedQuestions] = useState<Set<number>>(
    new Set(),
  )

  const toggleQuestion = useCallback((index: number) => {
    setCheckedQuestions((prev) => {
      const next = new Set(prev)
      if (next.has(index)) {
        next.delete(index)
      } else {
        next.add(index)
      }
      return next
    })
  }, [])

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">
          {t("analysis.notaryChecklist")}
          <Badge variant="outline" className="ml-2 text-xs">
            {checkedQuestions.size}/{questions.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {questions.map((item, i) => {
          const isChecked = checkedQuestions.has(i)
          return (
            <button
              key={item.question}
              type="button"
              className="flex items-start gap-3 w-full text-left p-2 rounded-md hover:bg-muted/50 transition-colors"
              onClick={() => toggleQuestion(i)}
            >
              {isChecked ? (
                <CheckSquare className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
              ) : (
                <Square className="h-4 w-4 shrink-0 mt-0.5 text-muted-foreground" />
              )}
              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    "text-sm",
                    isChecked && "line-through text-muted-foreground",
                  )}
                >
                  {item.question}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="outline" className="text-xs">
                    {levelLabel(t, item.priority)}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {item.relatedClause}
                  </span>
                </div>
              </div>
            </button>
          )
        })}
      </CardContent>
    </Card>
  )
}

/** Default component. AI-analyzed Kaufvertrag clauses and notary checklist. */
function ClauseAnalysis(props: Readonly<IProps>) {
  const { analysis, language = "en" } = props
  const { t } = useTranslation("documents")
  const explanationLabel =
    language === "de"
      ? t("analysis.explanationDe")
      : t("analysis.explanationEn")
  const [expandedClauses, setExpandedClauses] = useState<Set<number>>(new Set())

  const toggleClause = useCallback((index: number) => {
    setExpandedClauses((prev) => {
      const next = new Set(prev)
      if (next.has(index)) {
        next.delete(index)
      } else {
        next.add(index)
      }
      return next
    })
  }, [])

  return (
    <div className="space-y-6">
      {/* AI attribution + overall risk */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex items-center gap-2 mb-3">
            <Bot className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              {t("analysis.aiNotary")}
            </span>
          </div>
          <div className="flex items-start gap-3">
            <Badge
              variant="outline"
              className={cn(
                "text-sm shrink-0",
                RISK_LEVEL_STYLES[analysis.overallRiskAssessment],
              )}
            >
              {riskBadgeLabel(t, analysis.overallRiskAssessment)}
            </Badge>
            <p className="text-sm text-muted-foreground">
              {analysis.overallRiskExplanation}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Contract summary */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">
            {t("analysis.contractSummary")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm">{analysis.summary}</p>
        </CardContent>
      </Card>

      {/* Analyzed clauses */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">
            {t("analysis.analyzedClauses")}
            <Badge variant="outline" className="ml-2 text-xs">
              {analysis.analyzedClauses.length}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {analysis.analyzedClauses.map((clause, i) => {
            const isExpanded = expandedClauses.has(i)
            return (
              <div key={clause.sectionName} className="border rounded-md">
                <button
                  type="button"
                  className="flex items-center justify-between w-full p-3 text-left hover:bg-muted/50 transition-colors"
                  onClick={() => toggleClause(i)}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    )}
                    <span className="text-sm font-medium truncate">
                      {clause.sectionNameEn}
                    </span>
                    <span className="text-xs text-muted-foreground truncate">
                      ({clause.sectionName})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-2">
                    {clause.pageNumber && (
                      <span className="text-xs text-muted-foreground">
                        {t("analysis.pageShort", { page: clause.pageNumber })}
                      </span>
                    )}
                    {clause.isUnusual && (
                      <AlertTriangle className="h-4 w-4 text-primary" />
                    )}
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-xs",
                        RISK_LEVEL_STYLES[clause.riskLevel],
                      )}
                    >
                      {levelLabel(t, clause.riskLevel)}
                    </Badge>
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-3 pb-3 space-y-3 border-t pt-3">
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">
                        {t("analysis.originalGerman")}
                      </p>
                      <p className="text-sm">{clause.originalText}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">
                        {explanationLabel}
                      </p>
                      <p className="text-sm">
                        {clause.plainEnglishExplanation}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">
                        {t("analysis.riskAssessment")}
                      </p>
                      <p className="text-sm">{clause.riskReason}</p>
                    </div>
                    {clause.unusualTerms.length > 0 && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">
                          {t("analysis.unusualTerms")}
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {clause.unusualTerms.map((term) => (
                            <Badge
                              key={term}
                              variant="outline"
                              className="text-xs"
                            >
                              {term}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </CardContent>
      </Card>

      {/* Notary checklist */}
      {analysis.notaryChecklist.length > 0 && (
        <NotaryChecklist questions={analysis.notaryChecklist} />
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ClauseAnalysis }
