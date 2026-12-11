/**
 * Clause Card Component
 * Expandable card showing original German text alongside the explanation,
 * labelled with the language the analysis was written in
 */

import { AlertTriangle, ChevronDown, ChevronRight, Tag } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { cn } from "@/common/utils"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import type { AnalysisLanguage, ClauseExplanation } from "@/models/contract"

interface IProps {
  clause: ClauseExplanation
  index: number
  /** Language of the stored analysis, not of the UI. */
  language: AnalysisLanguage
}

/******************************************************************************
                              Constants
******************************************************************************/

// Outline badges stay neutral; only a high risk takes the destructive token.
const RISK_STYLES: Record<string, string> = {
  high: "text-destructive",
  medium: "",
  low: "",
}

// The explanation label names the analysis language, which can differ from
// the UI language (an English analysis read in the German UI and vice versa).
const EXPLANATION_LABEL_KEYS = {
  en: "clause.explanation",
  de: "clause.explanationGerman",
} as const

/******************************************************************************
                              Components
******************************************************************************/

/** Single expandable clause card. */
function ClauseCard(props: Readonly<IProps>) {
  const { clause, index, language } = props
  const { t, i18n } = useTranslation("contract")
  // German readers, and any German analysis, get the German section name;
  // English keeps the translated name with the German one beside it.
  const isGerman = i18n.resolvedLanguage === "de" || language === "de"
  const [expanded, setExpanded] = useState(index === 0)

  return (
    <Card className="overflow-hidden">
      <CardHeader className="py-3 px-4">
        <button
          type="button"
          className="w-full min-w-0 text-left cursor-pointer select-none"
          onClick={() => setExpanded((v) => !v)}
        >
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              {expanded ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              )}
              <span className="min-w-0 text-sm font-medium truncate">
                {index + 1}.{" "}
                {isGerman ? clause.sectionName : clause.sectionNameEn}
              </span>
              {!isGerman && (
                <span className="text-xs text-muted-foreground hidden sm:inline truncate">
                  ({clause.sectionName})
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {clause.isUnusual && (
                <Badge variant="outline" className="text-xs">
                  <AlertTriangle className="h-3 w-3 mr-1" />
                  {t("clause.unusual")}
                </Badge>
              )}
              <Badge
                variant="outline"
                className={cn("text-xs", RISK_STYLES[clause.riskLevel])}
              >
                {t(`clause.risk.${clause.riskLevel}`)}
              </Badge>
            </div>
          </div>
        </button>
      </CardHeader>

      {expanded && (
        <CardContent className="pt-0 pb-4 px-4">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Original German */}
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                {t("clause.original")}
              </p>
              <div className="text-sm text-muted-foreground leading-relaxed">
                {clause.originalText}
              </div>
            </div>

            {/* Explanation, in the analysis language */}
            <div className="space-y-1">
              <p
                className="text-xs font-medium text-muted-foreground uppercase tracking-wide"
                data-testid="clause-explanation-label"
              >
                {t(EXPLANATION_LABEL_KEYS[language])}
              </p>
              <div className="text-sm leading-relaxed">
                {clause.plainEnglishExplanation}
              </div>
            </div>
          </div>

          {/* Risk reason */}
          <div className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
            <AlertTriangle className="h-4 w-4 shrink-0 text-primary" />
            <span>{clause.riskReason}</span>
          </div>

          {/* Unusual terms */}
          {clause.unusualTerms.length > 0 && (
            <div className="mt-2 flex items-start gap-2 text-xs">
              <Tag className="h-4 w-4 shrink-0 text-primary" />
              <div className="flex flex-wrap gap-1">
                {clause.unusualTerms.map((term) => (
                  <Badge key={term} variant="outline" className="text-xs">
                    {term}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ClauseCard }
