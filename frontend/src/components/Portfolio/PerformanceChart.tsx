/**
 * Portfolio Performance Chart
 * 12-month line chart showing income, expenses, and net cash flow.
 * Shows ghost/placeholder state with sample data when no transactions exist.
 */

import type { TFunction } from "i18next"
import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { EUR_FORMATTER_0 } from "@/common/utils/formatters"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useIsMobile } from "@/hooks/useMobile"
import { getDateLocale, getNumberLocale } from "@/i18n/locales"
import type { PortfolioPerformance } from "@/models/portfolio"

interface IProps {
  performance: PortfolioPerformance
}

/******************************************************************************
                              Constants
******************************************************************************/

const CURRENCY = EUR_FORMATTER_0

/** Placeholder months (Jan–Dec) shown behind the empty-state overlay. */
const SAMPLE_DATA = [
  { month: "2026-01", income: 2400, expenses: 1800, netCashFlow: 600 },
  { month: "2026-02", income: 2400, expenses: 1600, netCashFlow: 800 },
  { month: "2026-03", income: 2400, expenses: 2100, netCashFlow: 300 },
  { month: "2026-04", income: 2400, expenses: 1700, netCashFlow: 700 },
  { month: "2026-05", income: 3600, expenses: 1900, netCashFlow: 1700 },
  { month: "2026-06", income: 3600, expenses: 2200, netCashFlow: 1400 },
  { month: "2026-07", income: 3600, expenses: 1800, netCashFlow: 1800 },
  { month: "2026-08", income: 3600, expenses: 2500, netCashFlow: 1100 },
  { month: "2026-09", income: 3600, expenses: 1700, netCashFlow: 1900 },
  { month: "2026-10", income: 4800, expenses: 2000, netCashFlow: 2800 },
  { month: "2026-11", income: 4800, expenses: 2300, netCashFlow: 2500 },
  { month: "2026-12", income: 4800, expenses: 2100, netCashFlow: 2700 },
]

const SERIES_KEYS = ["income", "expenses", "netCashFlow"] as const

type SeriesKey = (typeof SERIES_KEYS)[number]

/******************************************************************************
                              Functions
******************************************************************************/

// Up to two decimals so nice tick steps stay distinct: 1050 -> "1.05k",
// 1400 -> "1.4k" (rounding to whole thousands showed "1k" twice).
function formatTickNumber(v: number): string {
  return v.toLocaleString(getNumberLocale(), { maximumFractionDigits: 2 })
}

function formatYAxisTick(t: TFunction<"portfolio">, v: number): string {
  const sign = v < 0 ? "\u2212" : ""
  const abs = Math.abs(v)
  if (abs >= 1_000_000) {
    const value = formatTickNumber(abs / 1_000_000)
    return `${sign}${t("common.tickM", { value })}`
  }
  if (abs >= 1_000) {
    const value = formatTickNumber(abs / 1_000)
    return `${sign}${t("common.tickK", { value })}`
  }
  return `${sign}${formatTickNumber(abs)}`
}

function formatMonthLabel(month: string): string {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString(getDateLocale(), {
    month: "short",
    timeZone: "UTC",
  })
}

function isSeriesKey(value: string): value is SeriesKey {
  return (SERIES_KEYS as readonly string[]).includes(value)
}

/******************************************************************************
                              Components
******************************************************************************/

/** Legend row above the chart. */
function ChartLegend() {
  const { t } = useTranslation("portfolio")
  return (
    <div className="flex flex-wrap items-center gap-4 text-xs">
      <span className="flex items-center gap-1.5">
        <span
          className="inline-block h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: "var(--chart-1)" }}
        />
        {t("common.income")}
      </span>
      <span className="flex items-center gap-1.5">
        <span
          className="inline-block h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: "var(--chart-2)" }}
        />
        {t("common.expenses")}
      </span>
      <span className="flex items-center gap-1.5">
        <span
          className="inline-block h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: "var(--chart-4)" }}
        />
        {t("common.netCashFlow")}
      </span>
    </div>
  )
}

/** Ghost overlay shown when there is no transaction data. */
function GhostOverlay() {
  const { t } = useTranslation("portfolio")
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center rounded-lg bg-background/60 backdrop-blur-[2px]">
      <div className="text-center">
        <p className="text-sm font-medium">{t("chart.emptyTitle")}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("chart.emptyBody")}
        </p>
      </div>
    </div>
  )
}

/** Default component. 12-month performance area chart with ghost state. */
function PerformanceChart(props: Readonly<IProps>) {
  const { performance } = props
  const isMobile = useIsMobile()
  const { t, i18n } = useTranslation("portfolio")
  const seriesLabels: Record<SeriesKey, string> = {
    income: t("common.income"),
    expenses: t("common.expenses"),
    netCashFlow: t("common.netCashFlow"),
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: month labels follow the language
  const chartData = useMemo(() => {
    const months = performance.hasData ? performance.months : SAMPLE_DATA
    return months.map((m) => ({
      label: formatMonthLabel(m.month),
      income: m.income,
      expenses: m.expenses,
      netCashFlow: m.netCashFlow,
    }))
  }, [performance, i18n.language])

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-base font-semibold">
          {t("chart.title")}
        </CardTitle>
        <ChartLegend />
      </CardHeader>
      <CardContent>
        <div className="relative">
          {!performance.hasData && <GhostOverlay />}
          <div className={!performance.hasData ? "opacity-40" : undefined}>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart
                data={chartData}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis
                  tick={{ fontSize: 12 }}
                  tickFormatter={(v: number) => formatYAxisTick(t, v)}
                  allowDecimals={false}
                  hide={isMobile}
                />
                <Tooltip
                  formatter={(value, name) => {
                    const key = String(name)
                    return [
                      CURRENCY.format(Number(value)),
                      isSeriesKey(key) ? seriesLabels[key] : key,
                    ]
                  }}
                  labelFormatter={String}
                />
                <Area
                  type="monotone"
                  dataKey="income"
                  name="income"
                  stroke="var(--chart-1)"
                  fill="var(--chart-1)"
                  fillOpacity={0.08}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="expenses"
                  name="expenses"
                  stroke="var(--chart-2)"
                  fill="var(--chart-2)"
                  fillOpacity={0.08}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="netCashFlow"
                  name="netCashFlow"
                  stroke="var(--chart-4)"
                  fill="var(--chart-4)"
                  fillOpacity={0.1}
                  strokeWidth={2}
                  strokeDasharray="6 3"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PerformanceChart }
export default PerformanceChart
