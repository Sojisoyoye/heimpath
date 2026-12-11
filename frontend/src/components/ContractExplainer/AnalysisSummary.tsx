/**
 * Analysis Summary
 * The overall risk badge and the summary card of a contract analysis, shared
 * by the explainer's own results and the public shared view.
 */

import { AlertTriangle } from "lucide-react"
import { useTranslation } from "react-i18next"
import { cn } from "@/common/utils"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import type { RiskLevel } from "@/models/contract"

/******************************************************************************
                              Types
******************************************************************************/

interface IRiskBadgeProps {
  risk: RiskLevel
}

interface ISummaryProps {
  summary: string
  /** Why the overall risk was given; only in the full analysis. */
  riskExplanation?: string | null
}

/******************************************************************************
                              Constants
******************************************************************************/

// Outline badges stay neutral; only a high risk takes the destructive token.
const RISK_BADGE_STYLES: Record<RiskLevel, string> = {
  high: "text-destructive",
  medium: "",
  low: "",
}

/******************************************************************************
                              Components
******************************************************************************/

/** "Overall: High Risk" badge. */
function OverallRiskBadge(props: Readonly<IRiskBadgeProps>) {
  const { risk } = props
  const { t } = useTranslation("contract")
  return (
    <Badge variant="outline" className={cn("text-xs", RISK_BADGE_STYLES[risk])}>
      {t(`results.overallRisk.${risk}`)}
    </Badge>
  )
}

/** Summary card, with the overall risk explanation when there is one. */
function AnalysisSummaryCard(props: Readonly<ISummaryProps>) {
  const { summary, riskExplanation } = props
  const { t } = useTranslation("contract")
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{t("results.summary")}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {summary}
        </p>
        {riskExplanation && (
          <>
            <Separator className="my-3" />
            <div className="flex items-start gap-2 text-sm text-muted-foreground">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
              <p>{riskExplanation}</p>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { AnalysisSummaryCard, OverallRiskBadge }
