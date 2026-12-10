/**
 * Mortgage Amortisation Chart
 * Stacked area chart: repayment (teal, the user's own series) and interest
 * (grey) over time
 */

import { useMemo } from "react"
import { useTranslation } from "react-i18next"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { EUR_FORMATTER_0 } from "@/common/utils/formatters"
import type { MortgageResult } from "@/models/mortgageAmortisation"

interface IProps {
  result: MortgageResult
  fixedRatePeriod: number
}

/******************************************************************************
                              Constants
******************************************************************************/

const CURRENCY = EUR_FORMATTER_0

/******************************************************************************
                              Functions
******************************************************************************/

function formatYAxisTick(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `${(v / 1_000).toFixed(0)}k`
  return `${v}`
}

/******************************************************************************
                              Components
******************************************************************************/

function MortgageAmortisationChart(props: Readonly<IProps>) {
  const { result, fixedRatePeriod } = props
  const { t } = useTranslation("calculators")

  const chartData = useMemo(
    () =>
      result.schedule.map((row) => ({
        name: t("mortgage.chart.yearShort", { year: row.year }),
        year: row.year,
        interest: Math.round(row.interestPortion),
        principal: Math.round(row.principalPortion + row.specialRepayment),
      })),
    [result.schedule, t],
  )

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-primary" />{" "}
          {t("mortgage.chart.repayment")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-chart-2" />{" "}
          {t("mortgage.chart.interest")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-0 w-4 border-t-2 border-dashed border-muted-foreground" />{" "}
          {t("mortgage.chart.fixedEnds")}
        </span>
      </div>
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart
          data={chartData}
          margin={{ top: 24, right: 8, left: 0, bottom: 0 }}
        >
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
            stroke="var(--border)"
          />
          <YAxis
            tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
            stroke="var(--border)"
            tickFormatter={formatYAxisTick}
          />
          <Tooltip
            formatter={(value, name) => {
              const label =
                name === "interest"
                  ? t("mortgage.chart.interest")
                  : t("mortgage.chart.repayment")
              return [CURRENCY.format(Number(value)), label]
            }}
            labelFormatter={String}
          />
          <ReferenceLine
            x={t("mortgage.chart.yearShort", { year: fixedRatePeriod })}
            stroke="var(--muted-foreground)"
            strokeDasharray="6 4"
            label={{
              value: t("mortgage.chart.fixedEnds"),
              position: "top",
              fontSize: 11,
              fill: "var(--muted-foreground)",
            }}
          />
          <Area
            type="monotone"
            dataKey="principal"
            name="principal"
            stackId="1"
            stroke="var(--chart-4)"
            fill="var(--chart-4)"
            fillOpacity={0.25}
            strokeWidth={2}
          />
          <Area
            type="monotone"
            dataKey="interest"
            name="interest"
            stackId="1"
            stroke="var(--chart-2)"
            fill="var(--chart-2)"
            fillOpacity={0.25}
            strokeWidth={2}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { MortgageAmortisationChart }
