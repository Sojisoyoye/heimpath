/**
 * Running Costs Tab Component
 * Displays Nebenkosten summary with KPI cards, alert banner, and category breakdown
 */

import type { TFunction } from "i18next"
import { AlertTriangle } from "lucide-react"
import { useTranslation } from "react-i18next"

import { formatEur } from "@/common/utils"
import { formatRate } from "@/common/utils/formatters"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { usePortfolioCostSummary } from "@/hooks/queries/usePortfolioQueries"
import { getDateLocale } from "@/i18n/locales"
import type { CostCategory } from "@/models/portfolio"
import { COST_CATEGORIES } from "@/models/portfolio"

interface IProps {
  propertyId: string
}

/******************************************************************************
                              Functions
******************************************************************************/

type PortfolioT = TFunction<"portfolio">

/** Over-estimate threshold used by the backend alert, in percent. */
const ALERT_THRESHOLD_PERCENT = 20

function getCategoryLabel(t: PortfolioT, category: string): string {
  return (COST_CATEGORIES as string[]).includes(category)
    ? t(`costCategories.${category as CostCategory}`)
    : category
}

const MONTH_YEAR: Intl.DateTimeFormatOptions = {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
}
const MONTH: Intl.DateTimeFormatOptions = { month: "short", timeZone: "UTC" }

/** "Sep–Nov 2026", "Nov 2025–Feb 2026" or "Nov 2026" for an ISO date range. */
function formatMonthRange(start: string, end: string): string {
  const locale = getDateLocale()
  const from = new Date(`${start.slice(0, 7)}-01T00:00:00Z`)
  const to = new Date(`${end.slice(0, 7)}-01T00:00:00Z`)
  const toLabel = to.toLocaleDateString(locale, MONTH_YEAR)
  if (from.getTime() === to.getTime()) return toLabel
  const sameYear = from.getUTCFullYear() === to.getUTCFullYear()
  const fromLabel = from.toLocaleDateString(
    locale,
    sameYear ? MONTH : MONTH_YEAR,
  )
  return `${fromLabel}–${toLabel}`
}

/** "€870 recorded over 3 months (Sep–Nov 2026)" / "€290 recorded in Nov 2026". */
function describeRecordedPeriod(
  t: PortfolioT,
  total: number,
  months: number,
  start: string | null,
  end: string | null,
): string {
  const amount = formatEur(total)
  if (!start || !end || months < 1) {
    return t("runningCosts.recorded", { amount })
  }
  const range = formatMonthRange(start, end)
  if (months === 1) return t("runningCosts.recordedIn", { amount, range })
  return t("runningCosts.recordedOver", { amount, months, range })
}

function formatVariancePercent(percent: number): string {
  const sign = percent > 0 ? "+" : ""
  return `${sign}${formatRate(percent)}`
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Running costs summary with KPIs and breakdown. */
function RunningCostsTab(props: Readonly<IProps>) {
  const { propertyId } = props
  const { t } = useTranslation("portfolio")
  const { data, isLoading } = usePortfolioCostSummary(propertyId)

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-16" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-48" />
      </div>
    )
  }

  if (!data || data.categories.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <p className="text-lg font-medium text-muted-foreground">
          {t("runningCosts.emptyTitle")}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("runningCosts.emptyBody")}
        </p>
      </div>
    )
  }

  // Average over the calendar months the costs span (at least one).
  const months = Math.max(1, data.monthsCovered || 0)
  const monthlyAverage = data.totalActual / months

  const varianceDisplay =
    data.totalVariance === null ? "-" : formatEur(data.totalVariance)

  let varianceColor = "text-muted-foreground"
  if (data.totalVariance !== null) {
    varianceColor =
      data.totalVariance > 0 ? "text-destructive" : "text-foreground"
  }

  return (
    <div className="space-y-6">
      {/* Alert banner */}
      {data.alertCategories.length > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>{t("runningCosts.alertTitle")}</AlertTitle>
          <AlertDescription>
            {t("runningCosts.alertBody", {
              threshold: formatRate(ALERT_THRESHOLD_PERCENT),
            })}{" "}
            <strong>
              {data.alertCategories
                .map((c) => getCategoryLabel(t, c))
                .join(", ")}
            </strong>
          </AlertDescription>
        </Alert>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card data-testid="running-costs-average">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("runningCosts.averageMonthly")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {formatEur(monthlyAverage)}
              <span className="text-sm font-normal text-muted-foreground">
                {t("runningCosts.perMonth")}
              </span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {describeRecordedPeriod(
                t,
                data.totalActual,
                data.monthsCovered,
                data.periodStart,
                data.periodEnd,
              )}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("runningCosts.variance")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className={`text-2xl font-bold ${varianceColor}`}>
              {varianceDisplay}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("runningCosts.highestCategory")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {data.highestCategory
                ? getCategoryLabel(t, data.highestCategory)
                : "-"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Category breakdown table */}
      <Card>
        <CardHeader>
          <CardTitle>{t("runningCosts.breakdown")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.category")}</TableHead>
                <TableHead className="text-right">
                  {t("runningCosts.actual")}
                </TableHead>
                <TableHead className="text-right">
                  {t("runningCosts.estimated")}
                </TableHead>
                <TableHead className="text-right">
                  {t("runningCosts.varianceColumn")}
                </TableHead>
                <TableHead>{t("runningCosts.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.categories.map((cat) => (
                <TableRow key={cat.category}>
                  <TableCell className="font-medium">
                    {getCategoryLabel(t, cat.category)}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatEur(cat.actualTotal)}
                  </TableCell>
                  <TableCell className="text-right">
                    {cat.estimatedTotal === null
                      ? "-"
                      : formatEur(cat.estimatedTotal)}
                  </TableCell>
                  <TableCell className="text-right">
                    {cat.variancePercent === null
                      ? "-"
                      : formatVariancePercent(cat.variancePercent)}
                  </TableCell>
                  <TableCell>
                    {cat.isOverThreshold ? (
                      <Badge variant="destructive">
                        {t("runningCosts.over")}
                      </Badge>
                    ) : (
                      <Badge variant="secondary">{t("runningCosts.ok")}</Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { RunningCostsTab }
export default RunningCostsTab
