/**
 * AfA Card — Depreciation (§7 EStG) breakdown
 * Collapsible hairline section with the annual AfA deduction and the yearly
 * tax saving chart
 */

import { type ReactNode, useMemo, useState } from "react"
import { Trans, useTranslation } from "react-i18next"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import {
  EUR_FORMATTER_0 as EUR_FORMATTER,
  formatRate,
} from "@/common/utils/formatters"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { AnnualCashflowRow } from "../types"

interface IProps {
  purchasePrice: number
  buildingSharePercent: number
  depreciationRatePercent: number
  marginalTaxRatePercent: number
  annualRows: AnnualCashflowRow[]
}

/******************************************************************************
                              Functions
******************************************************************************/

/**
 * Return the standard §7 Abs. 4 EStG AfA rate.
 * Note: the 3% rate applies to buildings completed (Fertigstellung) from
 * 1 January 2023 (JStG 2022), not simply built in 2023+.
 * Use the completion year when evaluating new-builds.
 */
function getAfaRate(year: number): number {
  if (year < 1925) return 2.5
  if (year >= 2023) return 3.0
  return 2.0
}

function formatYAxisTick(v: number): string {
  if (Math.abs(v) >= 1_000) return `${(v / 1_000).toFixed(0)}k`
  return `${v}`
}

/******************************************************************************
                              Components
******************************************************************************/

/** One key metric in the 2×2 grid. */
function Metric(
  props: Readonly<{ label: string; value: number; note?: ReactNode }>,
) {
  const { label, value, note } = props
  return (
    <div className="border-b py-3 pr-3 odd:pr-3 even:border-l even:pl-3 [&:nth-last-child(-n+2)]:border-b-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-semibold">{EUR_FORMATTER.format(value)}</p>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}

/** Default component. Collapsible AfA depreciation breakdown card. */
function AfaCard(props: Readonly<IProps>) {
  const {
    purchasePrice,
    buildingSharePercent,
    depreciationRatePercent,
    marginalTaxRatePercent,
    annualRows,
  } = props
  const { t } = useTranslation("evaluate")

  const [isOpen, setIsOpen] = useState(false)
  const [completionYear, setCompletionYear] = useState("")

  const buildingValue = purchasePrice * (buildingSharePercent / 100)
  const annualAfa = buildingValue * (depreciationRatePercent / 100)
  const afaTaxSaving = annualAfa * (marginalTaxRatePercent / 100)

  const suggestedRate =
    completionYear && Number(completionYear) >= 1800
      ? getAfaRate(Number(completionYear))
      : null

  const chartData = useMemo(
    () =>
      annualRows.map((r) => ({
        name: t("result.afa.chartYear", { year: r.year }),
        taxSaving: Math.round(r.actualTaxSaving),
      })),
    [annualRows, t],
  )

  const totalTaxSaving = annualRows.reduce((s, r) => s + r.actualTaxSaving, 0)

  function handleToggle() {
    setIsOpen((o) => !o)
  }

  return (
    <section className="border-t pt-4">
      <button
        type="button"
        className="flex w-full items-center justify-between text-left font-semibold"
        onClick={handleToggle}
        aria-expanded={isOpen}
      >
        {t("result.afa.heading")}
        <span aria-hidden="true" className="text-xl font-normal text-ink-3">
          {isOpen ? "\u2212" : "+"}
        </span>
      </button>

      {isOpen && (
        <div className="mt-4 space-y-4">
          {/* Completion year helper */}
          <div className="space-y-1">
            <Label
              htmlFor="afa-completion-year"
              className="text-xs text-muted-foreground"
            >
              {t("result.afa.completionYear")}
            </Label>
            <Input
              id="afa-completion-year"
              type="number"
              min="1800"
              max="2030"
              placeholder={t("result.afa.completionYearPlaceholder")}
              value={completionYear}
              onChange={(e) => setCompletionYear(e.target.value)}
              className="h-8 text-sm"
            />
            {suggestedRate !== null && (
              <p className="text-xs text-muted-foreground">
                <Trans
                  t={t}
                  i18nKey="result.afa.standardRate"
                  values={{
                    year: completionYear,
                    rate: formatRate(suggestedRate),
                  }}
                  components={{ strong: <span className="font-medium" /> }}
                />
                {suggestedRate !== depreciationRatePercent && (
                  <span className="ml-1">
                    {t("result.afa.youHaveSet", {
                      rate: formatRate(depreciationRatePercent),
                    })}
                  </span>
                )}
                {Number(completionYear) >= 2023 && (
                  <span className="ml-1">{t("result.afa.newBuild")}</span>
                )}
              </p>
            )}
          </div>

          {/* Key metrics */}
          <div className="tabular-nums grid grid-cols-2 border-y text-sm">
            <Metric
              label={t("result.afa.buildingValue")}
              value={buildingValue}
              note={t("result.afa.ofPurchasePrice", {
                percent: formatRate(buildingSharePercent),
              })}
            />
            <Metric
              label={t("result.afa.perYear")}
              value={annualAfa}
              note={t("result.afa.timesBuildingValue", {
                rate: formatRate(depreciationRatePercent),
              })}
            />
            <Metric
              label={t("result.afa.taxSavingPerYear")}
              value={afaTaxSaving}
              note={t("result.afa.atMarginalRate", {
                rate: formatRate(marginalTaxRatePercent),
              })}
            />
            <Metric
              label={t("result.afa.taxSavingYears", {
                years: annualRows.length,
              })}
              value={totalTaxSaving}
            />
          </div>

          {/* Bar chart — annual tax saving */}
          {chartData.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                {t("result.afa.chartTitle")}
              </p>
              <ResponsiveContainer width="100%" height={160}>
                <BarChart
                  data={chartData}
                  margin={{ top: 4, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis
                    tick={{ fontSize: 10 }}
                    tickFormatter={formatYAxisTick}
                    width={40}
                  />
                  <Tooltip
                    formatter={(value, name) => [
                      EUR_FORMATTER.format(Number(value)),
                      name === "taxSaving"
                        ? t("result.afa.chartSeries")
                        : String(name),
                    ]}
                    labelFormatter={String}
                  />
                  <Bar
                    dataKey="taxSaving"
                    fill="var(--chart-2)"
                    radius={[2, 2, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { AfaCard }
