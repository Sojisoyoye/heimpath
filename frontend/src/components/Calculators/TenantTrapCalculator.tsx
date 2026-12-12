/**
 * Tenant Trap Stress Test Calculator
 * Models portfolio cash-flow survival if a percentage of tenants stop paying
 */

import {
  AlertTriangle,
  CheckCircle2,
  Info,
  RefreshCw,
  ShieldAlert,
} from "lucide-react"
import { useMemo, useState } from "react"
import { Trans, useTranslation } from "react-i18next"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { cn } from "@/common/utils"
import {
  EUR_FORMATTER_0,
  formatCompactNumber,
  formatRate,
} from "@/common/utils/formatters"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import type { AdvancedT } from "./common/advancedFormat"
import { FormRow } from "./common/FormRow"
import { MetricCard } from "./common/MetricCard"

/******************************************************************************
                              Types
******************************************************************************/

interface CalculatorInputs {
  numUnits: string
  avgMonthlyRent: string
  avgMonthlyMortgage: string
  monthlyFixedCosts: string
  cashReserves: string
  nonPayingPct: number
  evictionMonths: string
  legalCostPerEviction: string
}

interface StressResults {
  nonPayingUnits: number
  monthlyIncomeLoss: number
  monthlyNetShortfall: number
  totalLegalCosts: number
  monthsBeforeLegal: number
  monthsAfterLegal: number
  recommendedBuffer: number
  bufferCoverageRatio: number
  verdict: "safe" | "warning" | "danger"
  chartData: Array<{ key: ChartBar; value: number }>
}

type ChartBar = "reserves" | "buffer"

interface IProps {
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const EUR = EUR_FORMATTER_0

/** The user's reserves: teal, muted red only when they run out (critical).
 * The recommended buffer bar is grey. */
const VERDICT_BAR_COLOR: Record<StressResults["verdict"], string> = {
  safe: "var(--chart-4)",
  warning: "var(--chart-4)",
  danger: "var(--chart-5)",
}

/** Steps of a German eviction, in order (keys under tenantTrap.steps). */
const EVICTION_STEPS = ["mahnung", "kuendigung", "klage", "vollzieher"] as const

const DEFAULT_INPUTS: CalculatorInputs = {
  numUnits: "",
  avgMonthlyRent: "",
  avgMonthlyMortgage: "",
  monthlyFixedCosts: "",
  cashReserves: "",
  nonPayingPct: 20,
  evictionMonths: "18",
  legalCostPerEviction: "5000",
}

/******************************************************************************
                              Functions
******************************************************************************/

function parseNum(v: string): number {
  return Number.parseFloat(v.replace(/[^\d.]/g, "")) || 0
}

function verdictVariant(
  verdict: StressResults["verdict"],
): "success" | "warning" | "danger" {
  if (verdict === "safe") return "success"
  if (verdict === "warning") return "warning"
  return "danger"
}

function formatMonths(t: AdvancedT, months: number): string {
  if (!Number.isFinite(months) || months <= 0) {
    return t("tenantTrap.duration.zero")
  }
  if (months >= 120) return t("tenantTrap.duration.tenPlus")
  const y = Math.floor(months / 12)
  const m = Math.round(months % 12)
  if (y === 0) return t("tenantTrap.duration.months", { count: m })
  if (m === 0) return t("tenantTrap.duration.years", { count: y })
  return t("tenantTrap.duration.yearsMonths", { years: y, months: m })
}

/** Calculate tenant-default stress test results. Returns null when required fields are missing. */
function calculateTenantStress(inputs: CalculatorInputs): StressResults | null {
  const numUnits = parseNum(inputs.numUnits)
  const avgMonthlyRent = parseNum(inputs.avgMonthlyRent)
  const avgMonthlyMortgage = parseNum(inputs.avgMonthlyMortgage)
  const monthlyFixedCosts = parseNum(inputs.monthlyFixedCosts)
  const cashReserves = parseNum(inputs.cashReserves)
  const evictionMonths = parseNum(inputs.evictionMonths)
  const legalCostPerEviction = parseNum(inputs.legalCostPerEviction)

  if (!numUnits || !avgMonthlyRent || !cashReserves) return null

  const nonPayingUnits = Math.round(numUnits * (inputs.nonPayingPct / 100))
  const monthlyIncomeLoss = nonPayingUnits * avgMonthlyRent

  // Total monthly outgoings are unchanged — mortgage + fixed costs still owed on all units
  const totalMonthlyOutgoings =
    numUnits * (avgMonthlyMortgage + monthlyFixedCosts)
  const totalMonthlyIncome = numUnits * avgMonthlyRent - monthlyIncomeLoss
  const monthlyNetShortfall = Math.max(
    0,
    totalMonthlyOutgoings - totalMonthlyIncome,
  )

  if (monthlyNetShortfall === 0) {
    // No shortfall — reserves are effectively infinite
    return {
      nonPayingUnits,
      monthlyIncomeLoss: 0,
      monthlyNetShortfall: 0,
      totalLegalCosts: 0,
      monthsBeforeLegal: Infinity,
      monthsAfterLegal: Infinity,
      recommendedBuffer: 0,
      bufferCoverageRatio: Infinity,
      verdict: "safe",
      chartData: [
        { key: "reserves", value: cashReserves },
        { key: "buffer", value: 0 },
      ],
    }
  }

  const totalLegalCosts = nonPayingUnits * legalCostPerEviction
  const monthsBeforeLegal = cashReserves / monthlyNetShortfall
  const monthsAfterLegal = Math.max(
    0,
    (cashReserves - totalLegalCosts) / monthlyNetShortfall,
  )

  // Recommended buffer: survive the full eviction period plus all legal costs
  const recommendedBuffer =
    evictionMonths * monthlyNetShortfall + totalLegalCosts

  const bufferCoverageRatio =
    recommendedBuffer > 0 ? cashReserves / recommendedBuffer : Infinity

  let verdict: StressResults["verdict"]
  if (bufferCoverageRatio >= 1) {
    verdict = "safe"
  } else if (bufferCoverageRatio >= 0.5) {
    verdict = "warning"
  } else {
    verdict = "danger"
  }

  const chartData: StressResults["chartData"] = [
    { key: "reserves", value: Math.round(cashReserves) },
    { key: "buffer", value: Math.round(recommendedBuffer) },
  ]

  return {
    nonPayingUnits,
    monthlyIncomeLoss,
    monthlyNetShortfall,
    totalLegalCosts,
    monthsBeforeLegal,
    monthsAfterLegal,
    recommendedBuffer,
    bufferCoverageRatio,
    verdict,
    chartData,
  }
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Tenant default stress test calculator. */
function TenantTrapCalculator(props: Readonly<IProps>) {
  const { className } = props
  const { t } = useTranslation("advancedCalculators")
  const [inputs, setInputs] = useState<CalculatorInputs>(DEFAULT_INPUTS)

  const results = useMemo(() => calculateTenantStress(inputs), [inputs])
  const chartData = results?.chartData.map((bar) => ({
    ...bar,
    name: t(`tenantTrap.chart.${bar.key}`),
  }))

  function handleChange(field: keyof CalculatorInputs, value: string | number) {
    setInputs((prev) => ({ ...prev, [field]: value }))
  }

  function handleReset() {
    setInputs(DEFAULT_INPUTS)
  }

  return (
    <div className={cn("space-y-6", className)}>
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <ShieldAlert className="h-5 w-5 text-muted-foreground" />
            {t("tenantTrap.title")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("tenantTrap.intro")}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={handleReset}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Inputs */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t("tenantTrap.portfolioDetails")}
            </CardTitle>
            <CardDescription>
              {t("tenantTrap.portfolioDescription")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormRow
              label={t("tenantTrap.numUnits")}
              htmlFor="numUnits"
              required
            >
              <Input
                id="numUnits"
                type="number"
                min="1"
                placeholder={t("tenantTrap.numUnitsPlaceholder")}
                value={inputs.numUnits}
                onChange={(e) => handleChange("numUnits", e.target.value)}
              />
            </FormRow>

            <FormRow
              label={t("tenantTrap.avgRent")}
              htmlFor="avgMonthlyRent"
              required
              tooltip={t("tenantTrap.avgRentTooltip")}
            >
              <Input
                id="avgMonthlyRent"
                type="number"
                min="0"
                placeholder={t("tenantTrap.avgRentPlaceholder")}
                value={inputs.avgMonthlyRent}
                onChange={(e) => handleChange("avgMonthlyRent", e.target.value)}
              />
            </FormRow>

            <FormRow
              label={t("tenantTrap.avgMortgage")}
              htmlFor="avgMonthlyMortgage"
              tooltip={t("tenantTrap.avgMortgageTooltip")}
            >
              <Input
                id="avgMonthlyMortgage"
                type="number"
                min="0"
                placeholder={t("tenantTrap.avgMortgagePlaceholder")}
                value={inputs.avgMonthlyMortgage}
                onChange={(e) =>
                  handleChange("avgMonthlyMortgage", e.target.value)
                }
              />
            </FormRow>

            <FormRow
              label={t("tenantTrap.fixedCosts")}
              htmlFor="monthlyFixedCosts"
              tooltip={t("tenantTrap.fixedCostsTooltip")}
            >
              <Input
                id="monthlyFixedCosts"
                type="number"
                min="0"
                placeholder={t("tenantTrap.fixedCostsPlaceholder")}
                value={inputs.monthlyFixedCosts}
                onChange={(e) =>
                  handleChange("monthlyFixedCosts", e.target.value)
                }
              />
            </FormRow>

            <FormRow
              label={t("tenantTrap.reserves")}
              htmlFor="cashReserves"
              required
              tooltip={t("tenantTrap.reservesTooltip")}
            >
              <Input
                id="cashReserves"
                type="number"
                min="0"
                placeholder={t("tenantTrap.reservesPlaceholder")}
                value={inputs.cashReserves}
                onChange={(e) => handleChange("cashReserves", e.target.value)}
              />
            </FormRow>

            <Separator />

            <FormRow
              label={t("tenantTrap.nonPaying")}
              htmlFor="nonPayingPct"
              tooltip={t("tenantTrap.nonPayingTooltip")}
            >
              <div className="flex items-center gap-3">
                <input
                  id="nonPayingPct"
                  type="range"
                  min={10}
                  max={50}
                  step={5}
                  value={inputs.nonPayingPct}
                  onChange={(e) =>
                    handleChange("nonPayingPct", Number(e.target.value))
                  }
                  className="flex-1 accent-primary"
                />
                <span className="w-12 text-right text-sm font-medium">
                  {formatRate(inputs.nonPayingPct)}
                </span>
              </div>
            </FormRow>

            <FormRow
              label={t("tenantTrap.evictionMonths")}
              htmlFor="evictionMonths"
              tooltip={t("tenantTrap.evictionMonthsTooltip")}
            >
              <Input
                id="evictionMonths"
                type="number"
                min="1"
                max="36"
                value={inputs.evictionMonths}
                onChange={(e) => handleChange("evictionMonths", e.target.value)}
              />
            </FormRow>

            <FormRow
              label={t("tenantTrap.legalCost")}
              htmlFor="legalCostPerEviction"
              tooltip={t("tenantTrap.legalCostTooltip")}
            >
              <Input
                id="legalCostPerEviction"
                type="number"
                min="0"
                value={inputs.legalCostPerEviction}
                onChange={(e) =>
                  handleChange("legalCostPerEviction", e.target.value)
                }
              />
            </FormRow>
          </CardContent>
        </Card>

        {/* Results */}
        <div className="space-y-4">
          {results ? (
            <>
              {/* Verdict */}
              <Alert
                variant={
                  results.verdict === "danger" ? "destructive" : "default"
                }
              >
                {results.verdict === "safe" ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <AlertTriangle className="h-4 w-4" />
                )}
                <AlertDescription className="font-medium">
                  {t(`tenantTrap.verdict.${results.verdict}`)}
                  {results.nonPayingUnits > 0 && (
                    <span className="ml-1 font-normal">
                      {t("tenantTrap.nonPayingUnits", {
                        count: results.nonPayingUnits,
                        rate: formatRate(inputs.nonPayingPct),
                      })}
                    </span>
                  )}
                </AlertDescription>
              </Alert>

              {/* KPI cards */}
              <div className="grid grid-cols-2 gap-3">
                <MetricCard
                  label={t("tenantTrap.incomeLoss")}
                  value={EUR.format(results.monthlyIncomeLoss)}
                  description={t("tenantTrap.incomeLossNote", {
                    count: results.nonPayingUnits,
                    rent: EUR.format(parseNum(inputs.avgMonthlyRent)),
                  })}
                  variant={
                    results.monthlyIncomeLoss === 0 ? "success" : "danger"
                  }
                />
                <MetricCard
                  label={t("tenantTrap.shortfall")}
                  value={EUR.format(results.monthlyNetShortfall)}
                  description={t("tenantTrap.shortfallNote")}
                  variant={
                    results.monthlyNetShortfall === 0 ? "success" : "warning"
                  }
                />
                <MetricCard
                  label={t("tenantTrap.preLegal")}
                  value={formatMonths(t, results.monthsBeforeLegal)}
                  description={t("tenantTrap.preLegalNote")}
                  variant={verdictVariant(results.verdict)}
                />
                <MetricCard
                  label={t("tenantTrap.postLegal")}
                  value={formatMonths(t, results.monthsAfterLegal)}
                  description={t("tenantTrap.postLegalNote", {
                    amount: EUR.format(results.totalLegalCosts),
                  })}
                  variant={verdictVariant(results.verdict)}
                />
              </div>

              <MetricCard
                label={t("tenantTrap.buffer")}
                value={EUR.format(results.recommendedBuffer)}
                description={t("tenantTrap.bufferNote", {
                  months: inputs.evictionMonths,
                })}
                variant={verdictVariant(results.verdict)}
              />

              {/* Chart */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">
                    {t("tenantTrap.chartTitle")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart
                      data={chartData}
                      margin={{ top: 4, right: 8, bottom: 4, left: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis
                        tickFormatter={(v: number) =>
                          formatCompactNumber(v, { thousandsOnly: true })
                        }
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip
                        formatter={(value) => [
                          EUR.format(Number(value)),
                          t("tenantTrap.chart.amount"),
                        ]}
                      />
                      <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                        {results.chartData.map((entry) => (
                          <Cell
                            key={entry.key}
                            fill={
                              entry.key === "reserves"
                                ? VERDICT_BAR_COLOR[results.verdict]
                                : "var(--chart-2)"
                            }
                          />
                        ))}
                      </Bar>
                      {results.recommendedBuffer > 0 && (
                        <ReferenceLine
                          y={results.recommendedBuffer}
                          stroke="var(--chart-1)"
                          strokeDasharray="4 4"
                          label={{
                            value: t("tenantTrap.chart.bufferLine"),
                            position: "right",
                            fontSize: 10,
                          }}
                        />
                      )}
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </>
          ) : (
            <Card className="flex min-h-[200px] items-center justify-center">
              <p className="text-sm text-muted-foreground">
                {t("tenantTrap.empty")}
              </p>
            </Card>
          )}
        </div>
      </div>

      {/* Educational section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Info className="h-4 w-4" />
            {t("tenantTrap.eduTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-2 text-sm text-muted-foreground">
            {EVICTION_STEPS.map((step) => (
              <li key={step}>
                <span className="font-medium text-foreground">
                  {t(`tenantTrap.steps.${step}Title`)}
                </span>{" "}
                {t(`tenantTrap.steps.${step}Body`)}
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-muted-foreground">
            <Trans
              t={t}
              i18nKey="tenantTrap.eduTotal"
              components={{ strong: <strong /> }}
            />
          </p>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        {t("tenantTrap.disclaimer")}
      </p>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { TenantTrapCalculator }
export default TenantTrapCalculator
