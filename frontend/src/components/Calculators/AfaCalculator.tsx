/**
 * AfA Calculator (Depreciation under § 7 EStG)
 * Calculates annual building depreciation for German rental properties.
 * Covers all three AfA rate tiers: pre-1925 (2.5%), 1925-2022 (2.0%), 2023+ (3.0%).
 */

import { RefreshCw, TrendingDown } from "lucide-react"
import { useCallback, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { cn } from "@/common/utils"
import {
  EUR_FORMATTER_0,
  EUR_FORMATTER_2,
  formatRate,
} from "@/common/utils/formatters"
import { AssumptionsNote } from "@/components/Common/AssumptionsNote"
import { ProfessionalsLink } from "@/components/Professionals"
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
import { formatPercentFixed } from "./common/advancedFormat"
import { FormRow } from "./common/FormRow"
import { MetricCard } from "./common/MetricCard"

/******************************************************************************
                              Types
******************************************************************************/

interface CalculatorInputs {
  propertyValue: string
  /** Land share (%) — land is not depreciable */
  landShare: string
  constructionYear: string
  annualRent: string
  /** Annual interest portion of mortgage (principal is NOT deductible) */
  mortgageInterest: string
  managementFee: string
  insurance: string
  grundsteuer: string
  maintenanceReserve: string
  /** Marginal income tax rate (%) */
  marginalTaxRate: string
}

interface CalculationResults {
  buildingValue: number
  landValue: number
  afaRate: number
  afaPerYear: number
  /** buildingValue / afaPerYear — years to fully depreciate */
  depreciationPeriodYears: number
  totalWerbungskosten: number
  /** annualRent − totalWerbungskosten; can be negative (offsets other income) */
  netTaxableIncome: number
  afaTaxSaving: number
  grossYield: number
  yearlyProjection: Array<{
    year: number
    annualAfaDeduction: number
    cumulativeTaxSaving: number
    buildingValueRemaining: number
  }>
}

interface IProps {
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const CURRENCY_FORMATTER = EUR_FORMATTER_0

const CURRENCY_DECIMAL_FORMATTER = EUR_FORMATTER_2

/** Land share presets by location type (%); labels under afa.landPresets. */
const LAND_SHARE_PRESETS = [
  { label: "cityCentre", value: 40 },
  { label: "city", value: 30 },
  { label: "suburban", value: 20 },
  { label: "rural", value: 10 },
] as const

const CURRENT_YEAR = new Date().getFullYear()

const DEFAULT_INPUTS: CalculatorInputs = {
  propertyValue: "",
  landShare: "30",
  constructionYear: "1995",
  annualRent: "",
  mortgageInterest: "",
  managementFee: "",
  insurance: "",
  grundsteuer: "",
  maintenanceReserve: "",
  marginalTaxRate: "42",
}

/******************************************************************************
                              Functions
******************************************************************************/

function parseNumber(v: string): number {
  return Number.parseFloat(v.replace(/[^\d.-]/g, "")) || 0
}

/**
 * AfA rate under § 7 Abs. 4 EStG:
 *   < 1925  → 2.5% (Altbau, 40-year period)
 *   1925–2022 → 2.0% (standard, 50-year period)
 *   ≥ 2023  → 3.0% (new build after Jahressteuergesetz 2022, ~33-year period)
 */
function getAfaRate(constructionYear: number): number {
  if (constructionYear < 1925) return 2.5
  if (constructionYear >= 2023) return 3.0
  return 2.0
}

function calcProjection(
  buildingValue: number,
  afaPerYear: number,
  afaTaxSaving: number,
): CalculationResults["yearlyProjection"] {
  return Array.from({ length: 10 }, (_, i) => {
    const year = i + 1
    return {
      year,
      annualAfaDeduction: afaPerYear,
      cumulativeTaxSaving: afaTaxSaving * year,
      buildingValueRemaining: Math.max(0, buildingValue - afaPerYear * year),
    }
  })
}

/** Main calculation — returns null when required inputs are missing. */
function calculateAfa(inputs: CalculatorInputs): CalculationResults | null {
  const propertyValue = parseNumber(inputs.propertyValue)
  const landShare = parseNumber(inputs.landShare)
  const constructionYear = Number.parseInt(inputs.constructionYear, 10)
  const annualRent = parseNumber(inputs.annualRent)
  const marginalTaxRate = parseNumber(inputs.marginalTaxRate)

  if (propertyValue <= 0 || annualRent <= 0) return null
  if (constructionYear < 1800 || constructionYear > CURRENT_YEAR) return null
  if (marginalTaxRate <= 0) return null

  const buildingValue = propertyValue * (1 - landShare / 100)
  const landValue = propertyValue * (landShare / 100)
  const afaRate = getAfaRate(constructionYear)
  const afaPerYear = buildingValue * (afaRate / 100)
  const depreciationPeriodYears = Math.round(buildingValue / afaPerYear)

  const totalWerbungskosten =
    afaPerYear +
    parseNumber(inputs.mortgageInterest) +
    parseNumber(inputs.managementFee) +
    parseNumber(inputs.insurance) +
    parseNumber(inputs.grundsteuer) +
    parseNumber(inputs.maintenanceReserve)

  const netTaxableIncome = annualRent - totalWerbungskosten
  const afaTaxSaving = afaPerYear * (marginalTaxRate / 100)
  const grossYield = annualRent / propertyValue

  return {
    buildingValue,
    landValue,
    afaRate,
    afaPerYear,
    depreciationPeriodYears,
    totalWerbungskosten,
    netTaxableIncome,
    afaTaxSaving,
    grossYield,
    yearlyProjection: calcProjection(buildingValue, afaPerYear, afaTaxSaving),
  }
}

/******************************************************************************
                              Components
******************************************************************************/

/** 10-year cumulative AfA tax saving bar chart. */
function ProjectionChart(
  props: Readonly<{ data: CalculationResults["yearlyProjection"] }>,
) {
  const { data } = props
  const { t } = useTranslation("advancedCalculators")
  if (data.length === 0) return null

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
        <XAxis
          dataKey="year"
          tick={{ fontSize: 11 }}
          tickFormatter={(v: number) => t("shared.yearShort", { year: v })}
        />
        <YAxis
          tick={{ fontSize: 11 }}
          tickFormatter={(v: number) => CURRENCY_FORMATTER.format(v)}
        />
        <Tooltip
          formatter={(value) => [
            CURRENCY_DECIMAL_FORMATTER.format(Number(value)),
            t("afa.cumulativeSaving"),
          ]}
        />
        <Bar
          dataKey="cumulativeTaxSaving"
          radius={[3, 3, 0, 0]}
          fill="var(--chart-4)"
          fillOpacity={0.85}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Default component. AfA depreciation calculator (§ 7 EStG). */
function AfaCalculator({ className }: Readonly<IProps>) {
  const { t } = useTranslation("advancedCalculators")
  const [inputs, setInputs] = useState<CalculatorInputs>(DEFAULT_INPUTS)

  const results = useMemo(() => calculateAfa(inputs), [inputs])

  const updateInput = useCallback(
    (key: keyof CalculatorInputs, value: string) => {
      setInputs((prev) => ({ ...prev, [key]: value }))
    },
    [],
  )

  const handleReset = useCallback(() => {
    setInputs(DEFAULT_INPUTS)
  }, [])

  const constructionYear = Number.parseInt(inputs.constructionYear, 10)
  const afaRatePreview = Number.isNaN(constructionYear)
    ? 2.0
    : getAfaRate(constructionYear)

  return (
    <div className={cn("space-y-6", className)}>
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Inputs Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingDown className="h-5 w-5" />
              {t("afa.title")}
            </CardTitle>
            <CardDescription>{t("afa.description")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Property Details */}
            <div className="space-y-4">
              <h4 className="font-medium text-sm text-muted-foreground">
                {t("afa.property")}
              </h4>

              <FormRow
                htmlFor="propertyValue"
                label={t("afa.purchasePrice")}
                tooltip={t("afa.purchasePriceTooltip")}
              >
                <Input
                  id="propertyValue"
                  type="number"
                  min="1"
                  step="1000"
                  placeholder="400000"
                  value={inputs.propertyValue}
                  onChange={(e) => updateInput("propertyValue", e.target.value)}
                />
              </FormRow>

              <FormRow
                htmlFor="landShare"
                label={t("afa.landShare")}
                tooltip={t("afa.landShareTooltip")}
              >
                <Input
                  id="landShare"
                  type="number"
                  min="0"
                  max="99"
                  step="1"
                  placeholder="30"
                  value={inputs.landShare}
                  onChange={(e) => updateInput("landShare", e.target.value)}
                />
              </FormRow>

              <div className="flex flex-wrap gap-2">
                {LAND_SHARE_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => updateInput("landShare", String(p.value))}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs transition-colors",
                      inputs.landShare === String(p.value)
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-muted-foreground/30 text-muted-foreground hover:border-primary hover:text-foreground",
                    )}
                  >
                    {t("afa.landPreset", {
                      label: t(`afa.landPresets.${p.label}`),
                      rate: formatRate(p.value),
                    })}
                  </button>
                ))}
              </div>

              <FormRow
                htmlFor="constructionYear"
                label={t("afa.constructionYear")}
                tooltip={t("afa.constructionYearTooltip")}
              >
                <div className="flex items-center gap-2">
                  <Input
                    id="constructionYear"
                    type="number"
                    min="1800"
                    max={CURRENT_YEAR}
                    step="1"
                    placeholder="1995"
                    value={inputs.constructionYear}
                    onChange={(e) =>
                      updateInput("constructionYear", e.target.value)
                    }
                  />
                  <span className="text-sm font-medium text-foreground whitespace-nowrap">
                    {t("afa.ratePreview", { rate: formatRate(afaRatePreview) })}
                  </span>
                </div>
              </FormRow>

              <FormRow
                htmlFor="annualRent"
                label={t("afa.annualRent")}
                tooltip={t("afa.annualRentTooltip")}
              >
                <Input
                  id="annualRent"
                  type="number"
                  min="1"
                  step="100"
                  placeholder="18000"
                  value={inputs.annualRent}
                  onChange={(e) => updateInput("annualRent", e.target.value)}
                />
              </FormRow>
            </div>

            <Separator />

            {/* Annual Werbungskosten */}
            <div className="space-y-4">
              <h4 className="font-medium text-sm text-muted-foreground">
                {t("afa.werbungskosten")}
              </h4>

              <FormRow
                htmlFor="mortgageInterest"
                label={t("afa.mortgageInterest")}
                optional
                tooltip={t("afa.mortgageInterestTooltip")}
              >
                <Input
                  id="mortgageInterest"
                  type="number"
                  min="0"
                  step="100"
                  placeholder="8000"
                  value={inputs.mortgageInterest}
                  onChange={(e) =>
                    updateInput("mortgageInterest", e.target.value)
                  }
                />
              </FormRow>

              <FormRow
                htmlFor="managementFee"
                label={t("afa.managementFee")}
                optional
                tooltip={t("afa.managementFeeTooltip")}
              >
                <Input
                  id="managementFee"
                  type="number"
                  min="0"
                  step="50"
                  placeholder="720"
                  value={inputs.managementFee}
                  onChange={(e) => updateInput("managementFee", e.target.value)}
                />
              </FormRow>

              <FormRow
                htmlFor="insurance"
                label={t("afa.insurance")}
                optional
                tooltip={t("afa.insuranceTooltip")}
              >
                <Input
                  id="insurance"
                  type="number"
                  min="0"
                  step="50"
                  placeholder="300"
                  value={inputs.insurance}
                  onChange={(e) => updateInput("insurance", e.target.value)}
                />
              </FormRow>

              <FormRow
                htmlFor="grundsteuer"
                label={t("afa.grundsteuer")}
                optional
                tooltip={t("afa.grundsteuerTooltip")}
              >
                <Input
                  id="grundsteuer"
                  type="number"
                  min="0"
                  step="50"
                  placeholder="500"
                  value={inputs.grundsteuer}
                  onChange={(e) => updateInput("grundsteuer", e.target.value)}
                />
              </FormRow>

              <FormRow
                htmlFor="maintenanceReserve"
                label={t("afa.maintenance")}
                optional
                tooltip={t("afa.maintenanceTooltip")}
              >
                <Input
                  id="maintenanceReserve"
                  type="number"
                  min="0"
                  step="100"
                  placeholder="2000"
                  value={inputs.maintenanceReserve}
                  onChange={(e) =>
                    updateInput("maintenanceReserve", e.target.value)
                  }
                />
              </FormRow>
            </div>

            <Separator />

            {/* Tax Rate */}
            <div className="space-y-4">
              <h4 className="font-medium text-sm text-muted-foreground">
                {t("afa.tax")}
              </h4>

              <FormRow
                htmlFor="marginalTaxRate"
                label={t("shared.marginalTaxRate")}
                tooltip={t("afa.marginalTaxRateTooltip")}
              >
                <Input
                  id="marginalTaxRate"
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  placeholder="42"
                  value={inputs.marginalTaxRate}
                  onChange={(e) =>
                    updateInput("marginalTaxRate", e.target.value)
                  }
                />
              </FormRow>
            </div>

            <Button variant="outline" onClick={handleReset} className="gap-2">
              <RefreshCw className="h-4 w-4" />
              {t("shared.reset")}
            </Button>
          </CardContent>
        </Card>

        {/* Results Card */}
        <Card>
          <CardHeader>
            <CardTitle>{t("afa.resultTitle")}</CardTitle>
            <CardDescription>{t("afa.resultDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            {results ? (
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <MetricCard
                    label={t("afa.annualDeduction")}
                    value={CURRENCY_FORMATTER.format(results.afaPerYear)}
                    description={t("afa.annualDeductionNote", {
                      rate: formatRate(results.afaRate),
                      amount: CURRENCY_FORMATTER.format(results.buildingValue),
                    })}
                    variant="success"
                  />
                  <MetricCard
                    label={t("afa.taxSaving")}
                    value={CURRENCY_FORMATTER.format(results.afaTaxSaving)}
                    description={t("shared.atMarginalRate", {
                      rate: formatRate(parseNumber(inputs.marginalTaxRate)),
                    })}
                    variant="success"
                  />
                  <MetricCard
                    label={t("afa.netTaxableIncome")}
                    value={CURRENCY_DECIMAL_FORMATTER.format(
                      results.netTaxableIncome,
                    )}
                    description={
                      results.netTaxableIncome < 0
                        ? t("afa.lossNote")
                        : t("afa.afterDeductions")
                    }
                    variant={
                      results.netTaxableIncome < 0 ? "success" : "default"
                    }
                  />
                  <MetricCard
                    label={t("afa.grossYield")}
                    value={formatPercentFixed(results.grossYield, 2)}
                    description={t("afa.grossYieldNote")}
                  />
                </div>

                <Separator />

                {/* Depreciation Breakdown */}
                <div className="space-y-2">
                  <h4 className="font-medium text-sm">{t("afa.breakdown")}</h4>
                  <div className="rounded-lg border p-4 space-y-2 text-sm">
                    <div className="flex justify-between text-muted-foreground">
                      <span>{t("afa.purchasePriceRow")}</span>
                      <span>
                        {CURRENCY_FORMATTER.format(
                          parseNumber(inputs.propertyValue),
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>
                        {t("afa.landValueRow", {
                          rate: formatRate(parseNumber(inputs.landShare)),
                        })}
                      </span>
                      <span>
                        {t("afa.minusAmount", {
                          amount: CURRENCY_FORMATTER.format(results.landValue),
                        })}
                      </span>
                    </div>
                    <div className="flex justify-between text-muted-foreground border-t pt-2">
                      <span>{t("afa.buildingValueRow")}</span>
                      <span>
                        {CURRENCY_FORMATTER.format(results.buildingValue)}
                      </span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>{t("afa.afaRateRow")}</span>
                      <span>{formatRate(results.afaRate)}</span>
                    </div>
                    <div className="flex justify-between font-medium border-t pt-2">
                      <span>{t("afa.annualDeductionRow")}</span>
                      <span>
                        {CURRENCY_FORMATTER.format(results.afaPerYear)}
                      </span>
                    </div>
                    <div className="flex justify-between text-muted-foreground text-xs pt-1">
                      <span>{t("afa.fullPeriod")}</span>
                      <span>
                        {t("afa.fullPeriodValue", {
                          years: results.depreciationPeriodYears,
                        })}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Rental Income Summary */}
                <div className="space-y-2">
                  <h4 className="font-medium text-sm">
                    {t("afa.incomeSummary")}
                  </h4>
                  <div className="rounded-lg border p-4 space-y-2 text-sm">
                    <div className="flex justify-between text-muted-foreground">
                      <span>{t("afa.grossIncome")}</span>
                      <span>
                        {CURRENCY_FORMATTER.format(
                          parseNumber(inputs.annualRent),
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>{t("afa.totalWerbungskosten")}</span>
                      <span>
                        {t("afa.minusAmount", {
                          amount: CURRENCY_FORMATTER.format(
                            results.totalWerbungskosten,
                          ),
                        })}
                      </span>
                    </div>
                    <div className="flex justify-between font-medium border-t pt-2">
                      <span>{t("afa.netTaxableIncomeRow")}</span>
                      <span>
                        {CURRENCY_DECIMAL_FORMATTER.format(
                          results.netTaxableIncome,
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <TrendingDown className="h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">{t("afa.empty")}</p>
                <p className="text-xs text-muted-foreground mt-2">
                  {t("shared.resultsUpdate")}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 10-Year Projection */}
      {results && (
        <Card>
          <CardHeader>
            <CardTitle>{t("afa.projectionTitle")}</CardTitle>
            <CardDescription>
              {t("afa.projectionDescription", {
                afa: CURRENCY_FORMATTER.format(results.afaPerYear),
                rate: formatRate(parseNumber(inputs.marginalTaxRate)),
                saving: CURRENCY_FORMATTER.format(results.afaTaxSaving),
              })}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <ProjectionChart data={results.yearlyProjection} />

            <Separator />

            <div>
              <h4 className="font-medium text-sm text-muted-foreground mb-3">
                {t("afa.yearByYear")}
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-muted-foreground">
                      <th className="py-2 text-left font-medium">
                        {t("afa.yearColumn")}
                      </th>
                      <th className="py-2 text-right font-medium">
                        {t("afa.annualAfa")}
                      </th>
                      <th className="py-2 text-right font-medium">
                        {t("afa.cumulativeSaving")}
                      </th>
                      <th className="py-2 text-right font-medium">
                        {t("afa.buildingValueLeft")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.yearlyProjection.map((row) => (
                      <tr key={row.year} className="border-b">
                        <td className="py-2">
                          {t("shared.year", { year: row.year })}
                        </td>
                        <td className="py-2 text-right">
                          {CURRENCY_FORMATTER.format(row.annualAfaDeduction)}
                        </td>
                        <td className="py-2 text-right font-medium">
                          {CURRENCY_FORMATTER.format(row.cumulativeTaxSaving)}
                        </td>
                        <td className="py-2 text-right text-muted-foreground">
                          {CURRENCY_FORMATTER.format(
                            row.buildingValueRemaining,
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <AssumptionsNote>{t("afa.assumptions")}</AssumptionsNote>

            <ProfessionalsLink topic="tax" />
          </CardContent>
        </Card>
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { AfaCalculator }
