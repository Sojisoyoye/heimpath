/**
 * KPI Summary Bar Component
 * Displays 4 key metrics as cards at the top of the portfolio page
 */

import { Building2, Euro, Home, TrendingUp } from "lucide-react"
import { useTranslation } from "react-i18next"
import { cn, formatEur } from "@/common/utils"
import { formatNumber, PERCENT_FORMATTER } from "@/common/utils/formatters"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { PortfolioSummary } from "@/models/portfolio"

interface IProps {
  summary: PortfolioSummary
}

/******************************************************************************
                              Constants
******************************************************************************/

/** A rate given in percent, with one decimal: 2.51 -> "2.5%" / "2,5 %". */
const formatPercent = (value: number) => PERCENT_FORMATTER.format(value / 100)

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Reusable 4-card KPI row. */
function KpiSummaryBar(props: Readonly<IProps>) {
  const { summary } = props
  const { t } = useTranslation("portfolio")

  const cards: {
    id: string
    title: string
    value: string
    icon: typeof Building2
    valueClassName?: string
    description?: string
  }[] = [
    {
      id: "properties",
      title: t("kpi.properties"),
      value: formatNumber(summary.totalProperties),
      icon: Building2,
    },
    {
      id: "net-cash-flow",
      title: t("common.netCashFlow"),
      value: formatEur(summary.netCashFlow),
      icon: Euro,
      valueClassName: summary.netCashFlow < 0 ? "text-destructive" : undefined,
    },
    {
      id: "vacancy-rate",
      title: t("kpi.vacancyRate"),
      value: formatPercent(summary.vacancyRate),
      icon: Home,
    },
    {
      id: "average-gross-yield",
      title: t("kpi.averageGrossYield"),
      value: formatPercent(summary.averageGrossYield),
      icon: TrendingUp,
      // Matches calculate_portfolio_summary: trailing-12-month rent scaled to
      // a year (target rent where none is recorded) / total purchase price.
      description: t("kpi.averageGrossYieldDescription"),
    },
  ]

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.id} data-testid={`kpi-${card.id}`}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {card.title}
            </CardTitle>
            <card.icon className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className={cn("text-2xl font-bold", card.valueClassName)}>
              {card.value}
            </div>
            {card.description && (
              <p className="mt-1 text-xs text-muted-foreground">
                {card.description}
              </p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { KpiSummaryBar }
export default KpiSummaryBar
