/**
 * Risk Warnings Component
 * Legal term warnings grouped by risk level
 */

import { AlertCircle, AlertTriangle, Info } from "lucide-react"
import { useTranslation } from "react-i18next"

import { cn } from "@/common/utils"
import { ProfessionalsLink } from "@/components/Professionals"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { DocumentRiskWarning } from "@/models/document"
import type { RiskLevel } from "./labels"

interface IProps {
  warnings: DocumentRiskWarning[]
}

/******************************************************************************
                              Constants
******************************************************************************/

const RISK_ORDER: RiskLevel[] = ["high", "medium", "low"]

const RISK_CONFIG: Record<
  RiskLevel,
  {
    icon: typeof AlertTriangle
    className: string
    cardClassName: string
  }
> = {
  high: {
    icon: AlertTriangle,
    className: "text-destructive",
    cardClassName: "",
  },
  medium: {
    icon: AlertCircle,
    className: "",
    cardClassName: "",
  },
  low: {
    icon: Info,
    className: "",
    cardClassName: "",
  },
}

/******************************************************************************
                              Functions
******************************************************************************/

/** Group warnings by risk level, sorted high first. */
function groupByRisk(
  warnings: DocumentRiskWarning[],
): [RiskLevel, DocumentRiskWarning[]][] {
  const groups: Record<string, DocumentRiskWarning[]> = {}
  for (const w of warnings) {
    const level = w.riskLevel
    if (!groups[level]) groups[level] = []
    groups[level].push(w)
  }

  return RISK_ORDER.filter((level) => groups[level]).map((level) => [
    level,
    groups[level],
  ])
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Risk warnings grouped by severity. */
function RiskWarnings(props: Readonly<IProps>) {
  const { warnings } = props
  const { t } = useTranslation("documents")

  if (!warnings.length) {
    return (
      <div className="text-center text-sm text-muted-foreground py-4">
        {t("warnings.none")}
      </div>
    )
  }

  const grouped = groupByRisk(warnings)

  return (
    <div className="space-y-4">
      {grouped.map(([level, items]) => {
        const config = RISK_CONFIG[level] || RISK_CONFIG.low
        const Icon = config.icon

        return (
          <Card key={level} className={cn(config.cardClassName)}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Icon className="h-4 w-4 text-primary" />
                {t(`riskGroup.${level}`)}
                <Badge
                  variant="outline"
                  className={cn("text-xs", config.className)}
                >
                  {items.length}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {items.map((warning, i) => (
                <div key={i} className="border rounded-md p-3 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">
                      {warning.originalTerm}
                    </span>
                    <span className="text-muted-foreground text-sm">
                      &rarr;
                    </span>
                    <span className="text-sm">{warning.translatedTerm}</span>
                    {warning.pageNumber && (
                      <span className="text-xs text-muted-foreground ml-auto">
                        {t("pageNumber", { page: warning.pageNumber })}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {warning.explanation}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        )
      })}
      <ProfessionalsLink topic="contract" />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { RiskWarnings }
