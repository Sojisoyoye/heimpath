/**
 * Ownership Comparison Chart
 * Dual-line area chart comparing private vs GmbH cumulative income
 */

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
import type { OwnershipComparisonResult } from "@/models/ownershipComparison"

interface IProps {
  results: OwnershipComparisonResult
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

function OwnershipComparisonChart(props: Readonly<IProps>) {
  const { results } = props
  const { t } = useTranslation("ownership")
  const privateLabel = t("labels.private")

  const chartData = useMemo(
    () =>
      results.private.projections.map((p, i) => ({
        name: t("chart.year", { year: p.year }),
        private: Math.round(p.cumulativeNetIncome),
        gmbh: Math.round(results.gmbh.projections[i].cumulativeNetIncome),
      })),
    [results, t],
  )

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-4 text-xs">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--chart-2)]" />{" "}
          {privateLabel}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--chart-4)]" />{" "}
          GmbH
        </span>
      </div>
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart
          data={chartData}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
          <XAxis dataKey="name" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} tickFormatter={formatYAxisTick} />
          <Tooltip
            formatter={(value, name) => {
              const label = name === "private" ? privateLabel : "GmbH"
              return [CURRENCY.format(Number(value)), label]
            }}
            labelFormatter={String}
          />
          <Area
            type="monotone"
            dataKey="private"
            name="private"
            stroke="var(--chart-2)"
            fill="var(--chart-2)"
            fillOpacity={0.1}
            strokeWidth={2}
          />
          <Area
            type="monotone"
            dataKey="gmbh"
            name="gmbh"
            stroke="var(--chart-4)"
            fill="var(--chart-4)"
            fillOpacity={0.1}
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

export { OwnershipComparisonChart }
