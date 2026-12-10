/**
 * KPI Summary Bar Component
 * Displays 4 key metrics as cards at the top of the portfolio page
 */

import { Building2, DollarSign, Home, TrendingUp } from "lucide-react"
import { cn, formatEur } from "@/common/utils"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { PortfolioSummary } from "@/models/portfolio"

interface IProps {
  summary: PortfolioSummary
}

/******************************************************************************
                              Constants
******************************************************************************/

const formatPercent = (value: number) => `${value.toFixed(1)}%`

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Reusable 4-card KPI row. */
function KpiSummaryBar(props: Readonly<IProps>) {
  const { summary } = props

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
      title: "Properties",
      value: String(summary.totalProperties),
      icon: Building2,
    },
    {
      id: "net-cash-flow",
      title: "Net Cash Flow",
      value: formatEur(summary.netCashFlow),
      icon: DollarSign,
      valueClassName: summary.netCashFlow < 0 ? "text-destructive" : undefined,
    },
    {
      id: "vacancy-rate",
      title: "Vacancy Rate",
      value: formatPercent(summary.vacancyRate),
      icon: Home,
    },
    {
      id: "average-gross-yield",
      title: "Avg. gross yield (annualised)",
      value: formatPercent(summary.averageGrossYield),
      icon: TrendingUp,
      // Matches calculate_portfolio_summary: trailing-12-month rent scaled to
      // a year (target rent where none is recorded) / total purchase price.
      description:
        "Rent from the last 12 months, scaled to a year, ÷ purchase price. Uses your target rent where no rent is recorded.",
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
