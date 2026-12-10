/**
 * Annual Cashflow Table
 * Line chart and year-by-year table of the multi-year projection, in greys
 * plus teal for the user's own equity (in-app UX redesign §4.3).
 */

import { useMemo, useState } from "react"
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

/** Greys for context, teal for the user's own series (chart tokens). */
const SERIES = [
  { key: "equity", label: "Your equity", color: "var(--chart-4)", width: 2 },
  {
    key: "propertyValue",
    label: "Property value",
    color: "var(--chart-2)",
    width: 1.5,
  },
  {
    key: "cumulativeCf",
    label: "Cashflow after tax, added up",
    color: "var(--chart-1)",
    width: 1.5,
  },
] as const

const SERIES_LABELS: Record<string, string> = Object.fromEntries(
  SERIES.map((s) => [s.key, s.label]),
)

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
  const exitIndex = rows.length - 1
  const sum = (pick: (r: AnnualCashflowRow) => number) =>
    rows.reduce((total, r) => total + pick(r), 0)

  return (
    <>
      <Table data-testid="annual-cashflow-table">
        <TableHeader>
          <TableRow>
            <TableHead>Year</TableHead>
            <TableHead className="text-right">Cold rent</TableHead>
            <TableHead className="text-right">Interest</TableHead>
            <TableHead className="text-right">Repayment</TableHead>
            <TableHead className="text-right">After tax</TableHead>
            <TableHead className="text-right">Property value</TableHead>
            <TableHead className="text-right">Your equity</TableHead>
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
                    (sale)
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
            <TableCell>Total</TableCell>
            <MoneyCell value={sum((r) => r.coldRent)} />
            <MoneyCell value={sum((r) => r.interest)} />
            <MoneyCell value={sum((r) => r.repayment)} />
            <MoneyCell value={sum((r) => r.netCfAfterTax)} />
            <TableCell />
            <TableCell />
          </TableRow>
        </TableFooter>
      </Table>
      <p className="mt-2 text-xs text-ink-3">
        The final year includes an assumed sale: projected property value minus
        the remaining loan, before selling costs and taxes.
      </p>
    </>
  )
}

/** Default component. Multi-year chart with an optional year-by-year table. */
function AnnualCashflowTable(props: Readonly<IProps>) {
  const { rows } = props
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
            {s.label}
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
            formatter={(value, name) => [
              formatMoney(Number(value)),
              SERIES_LABELS[String(name)] ?? String(name),
            ]}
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
          ? "Hide the year-by-year table"
          : "Show the year-by-year table"}
      </button>
      {tableOpen && <YearTable rows={rows} />}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { AnnualCashflowTable }
