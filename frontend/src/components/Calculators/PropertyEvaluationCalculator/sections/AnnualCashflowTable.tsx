/**
 * Annual Cashflow Table
 * Line chart and year-by-year table of the multi-year projection, in greys
 * plus teal for the user's own equity (in-app UX redesign §4.3).
 */

import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { cn, formatMoney } from "@/common/utils"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { AnnualCashflowRow } from "../types"

interface IProps {
  rows: AnnualCashflowRow[]
}

/******************************************************************************
                              Constants
******************************************************************************/

/**
 * Greys for context, teal for the user's own series (chart tokens). Labels
 * are translation keys, translated when rendered.
 */
const SERIES = [
  {
    key: "equity",
    labelKey: "result.cashflow.seriesEquity",
    color: "var(--chart-4)",
    width: 2,
  },
  {
    key: "propertyValue",
    labelKey: "result.cashflow.seriesPropertyValue",
    color: "var(--chart-2)",
    width: 1.5,
  },
  {
    key: "cumulativeCf",
    labelKey: "result.cashflow.seriesCumulative",
    color: "var(--chart-1)",
    width: 1.5,
  },
] as const

/** Money column headings of the year-by-year table, in order. */
const NUMBER_COLUMNS = [
  "result.cashflow.coldRent",
  "result.cashflow.interest",
  "result.cashflow.repayment",
  "result.cashflow.afterTax",
  "result.cashflow.propertyValue",
  "result.cashflow.equity",
] as const

/******************************************************************************
                              Functions
******************************************************************************/

function formatYAxisTick(v: number): string {
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`
  if (Math.abs(v) >= 1_000) return `${(v / 1_000).toFixed(0)}k`
  return `${v}`
}

/******************************************************************************
                              Components
******************************************************************************/

/** Money cell; muted red only for losses. */
function MoneyCell(props: { value: number; className?: string }) {
  const { value, className } = props
  return (
    <TableCell
      className={cn(
        "text-right",
        Math.round(value) < 0 && "text-destructive",
        className,
      )}
    >
      {formatMoney(value)}
    </TableCell>
  )
}

/** Year-by-year table; the last year includes the assumed sale. */
function YearTable(props: IProps) {
  const { rows } = props
  const { t } = useTranslation("evaluate")
  const exitIndex = rows.length - 1
  const sum = (pick: (r: AnnualCashflowRow) => number) =>
    rows.reduce((total, r) => total + pick(r), 0)

  return (
    <>
      <Table data-testid="annual-cashflow-table">
        <TableHeader>
          <TableRow>
            <TableHead>{t("result.cashflow.year")}</TableHead>
            {NUMBER_COLUMNS.map((key) => (
              <TableHead key={key} className="text-right">
                {t(key)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, i) => (
            <TableRow
              key={row.year}
              className={cn(i === exitIndex && "font-medium")}
            >
              <TableCell className="whitespace-nowrap">
                {row.year}
                {i === exitIndex && (
                  <span className="ml-1 text-xs font-normal text-ink-3">
                    {t("result.cashflow.sale")}
                  </span>
                )}
              </TableCell>
              <MoneyCell value={row.coldRent} />
              <MoneyCell value={row.interest} />
              <MoneyCell value={row.repayment} />
              <MoneyCell value={row.netCfAfterTax} />
              <MoneyCell value={row.propertyValue} />
              <MoneyCell value={row.equityBuildupAccumulated} />
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell>{t("result.cashflow.total")}</TableCell>
            <MoneyCell value={sum((r) => r.coldRent)} />
            <MoneyCell value={sum((r) => r.interest)} />
            <MoneyCell value={sum((r) => r.repayment)} />
            <MoneyCell value={sum((r) => r.netCfAfterTax)} />
            <TableCell />
            <TableCell />
          </TableRow>
        </TableFooter>
      </Table>
      <p className="mt-2 text-xs text-ink-3">{t("result.cashflow.saleNote")}</p>
    </>
  )
}

/** Default component. Multi-year chart with an optional year-by-year table. */
function AnnualCashflowTable(props: Readonly<IProps>) {
  const { rows } = props
  const { t } = useTranslation("evaluate")
  const [tableOpen, setTableOpen] = useState(false)

  const chartData = useMemo(() => {
    let cumCf = 0
    return rows.map((r) => {
      cumCf += r.netCfAfterTax
      return {
        name: String(r.year),
        propertyValue: Math.round(r.propertyValue),
        equity: Math.round(r.equityBuildupAccumulated),
        cumulativeCf: Math.round(cumCf),
      }
    })
  }, [rows])

  if (rows.length === 0) return null

  return (
    <div className="space-y-4">
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
        {SERIES.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-0.5 w-4"
              style={{ backgroundColor: s.color }}
            />
            {t(s.labelKey)}
          </li>
        ))}
      </ul>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart
          data={chartData}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        >
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 11, fill: "var(--ink-3)" }}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "var(--ink-3)" }}
            tickFormatter={formatYAxisTick}
            tickLine={false}
            axisLine={false}
            width={44}
          />
          <Tooltip
            formatter={(value, name) => {
              const series = SERIES.find((s) => s.key === name)
              return [
                formatMoney(Number(value)),
                series ? t(series.labelKey) : String(name),
              ]
            }}
            labelFormatter={String}
          />
          {SERIES.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              stroke={s.color}
              strokeWidth={s.width}
              dot={false}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>

      <button
        type="button"
        onClick={() => setTableOpen((o) => !o)}
        aria-expanded={tableOpen}
        className="text-sm font-medium underline underline-offset-4 hover:text-muted-foreground"
      >
        {tableOpen
          ? t("result.cashflow.hideTable")
          : t("result.cashflow.showTable")}
      </button>
      {tableOpen && <YearTable rows={rows} />}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { AnnualCashflowTable }
