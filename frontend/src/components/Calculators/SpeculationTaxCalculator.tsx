/**
 * Speculation Tax Calculator (§ 23 EStG)
 * Calculates German capital-gains tax liability on property sales within 10 years
 */

import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Euro,
  RefreshCw,
  Scale,
} from "lucide-react"
import { useMemo, useState } from "react"
import { Trans, useTranslation } from "react-i18next"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { cn } from "@/common/utils"
import {
  EUR_FORMATTER_0,
  formatNumber,
  formatRate,
  PERCENT_FORMATTER,
} from "@/common/utils/formatters"
import { AssumptionsNote } from "@/components/Common/AssumptionsNote"
import { Badge } from "@/components/ui/badge"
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
import { Switch } from "@/components/ui/switch"
import type { AdvancedT } from "./common/advancedFormat"
import { FormRow } from "./common/FormRow"
import { MetricCard } from "./common/MetricCard"

/******************************************************************************
                              Types
******************************************************************************/

interface CalculatorInputs {
  purchasePrice: string
  purchaseYear: string
  purchaseCosts: string
  renovationCosts: string
  salePrice: string
  sellingCosts: string
  marginalTaxRate: string
  isPrimaryResidence: boolean
}

/** Why a sale is tax-free (keys under speculationTax.exemption). */
type ExemptionReason = "tenYear" | "primaryResidence" | "freigrenze"

interface CalculationResults {
  totalAcquisitionCost: number
  netTaxableGain: number
  holdingYears: number
  taxFreeYear: number
  yearsUntilTaxFree: number
  isExempt: boolean
  exemptionReason: ExemptionReason | null
  taxLiability: number
  effectiveTaxRate: number
  netProceeds: number
  netProfit: number
  yearlyProjection: Array<{
    year: number
    holdingYears: number
    netProceeds: number
    taxLiability: number
  }>
}

interface IProps {
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const CURRENCY_FORMATTER = EUR_FORMATTER_0

/** Gains up to this amount are tax-free (Freigrenze, § 23 Abs. 3 EStG). */
const FREIGRENZE = 600

const DEFAULT_INPUTS: CalculatorInputs = {
  purchasePrice: "",
  purchaseYear: "",
  purchaseCosts: "",
  renovationCosts: "",
  salePrice: "",
  sellingCosts: "",
  marginalTaxRate: "42",
  isPrimaryResidence: false,
}

/******************************************************************************
                              Functions
******************************************************************************/

/** Parse a potentially formatted number string to a float. */
function parseNumber(v: string): number {
  return Number.parseFloat(v.replace(/[^\d.-]/g, "")) || 0
}

/** Map net profit value to a MetricCard variant. */
function netProfitVariant(value: number): "success" | "danger" | "default" {
  if (value > 0) return "success"
  if (value < 0) return "danger"
  return "default"
}

/** Determine the exemption reason string from the three § 23 EStG conditions. */
function getExemptionReason(
  holdingYears: number,
  isPrimaryResidence: boolean,
  netTaxableGain: number,
): ExemptionReason | null {
  if (holdingYears >= 10) return "tenYear"
  if (isPrimaryResidence) return "primaryResidence"
  if (netTaxableGain <= FREIGRENZE) return "freigrenze"
  return null
}

/** Format Y-axis tick values as compact labels (M / k). */
function formatAxisTick(t: AdvancedT, v: number): string {
  if (v >= 1_000_000) {
    return t("shared.axisMillions", { value: formatNumber(v / 1_000_000, 1) })
  }
  if (v >= 1_000) {
    return t("shared.axisThousands", { value: formatNumber(v / 1_000, 0) })
  }
  return `${v}`
}

/** Calculate speculation tax results from inputs. Returns null when required fields missing. */
function calculateSpeculationTax(
  inputs: CalculatorInputs,
): CalculationResults | null {
  const purchasePrice = parseNumber(inputs.purchasePrice)
  const purchaseYear = Number.parseInt(inputs.purchaseYear, 10)
  const purchaseCosts = parseNumber(inputs.purchaseCosts)
  const renovationCosts = parseNumber(inputs.renovationCosts)
  const salePrice = parseNumber(inputs.salePrice)
  const sellingCosts = parseNumber(inputs.sellingCosts)
  const marginalTaxRate = parseNumber(inputs.marginalTaxRate)

  const currentYear = new Date().getFullYear()

  if (
    !purchasePrice ||
    !salePrice ||
    !purchaseYear ||
    purchaseYear < 1900 ||
    purchaseYear > currentYear
  )
    return null

  const holdingYears = currentYear - purchaseYear
  const taxFreeYear = purchaseYear + 10

  const totalAcquisitionCost = purchasePrice + purchaseCosts + renovationCosts
  const netTaxableGain = salePrice - sellingCosts - totalAcquisitionCost

  const isExempt =
    holdingYears >= 10 ||
    inputs.isPrimaryResidence ||
    netTaxableGain <= FREIGRENZE
  const exemptionReason = getExemptionReason(
    holdingYears,
    inputs.isPrimaryResidence,
    netTaxableGain,
  )

  const taxLiability = isExempt
    ? 0
    : Math.max(0, netTaxableGain) * (marginalTaxRate / 100)
  const netProceeds = salePrice - sellingCosts - taxLiability
  const netProfit = netProceeds - totalAcquisitionCost
  const effectiveTaxRate =
    netTaxableGain > 0 ? taxLiability / netTaxableGain : 0

  const yearlyProjection = Array.from({ length: 12 }, (_, i) => {
    const hy = i + 1
    const taxIfSold =
      hy >= 10 || inputs.isPrimaryResidence || netTaxableGain <= FREIGRENZE
        ? 0
        : Math.max(0, netTaxableGain) * (marginalTaxRate / 100)
    return {
      year: purchaseYear + hy,
      holdingYears: hy,
      netProceeds: salePrice - sellingCosts - taxIfSold,
      taxLiability: taxIfSold,
    }
  })

  return {
    totalAcquisitionCost,
    netTaxableGain,
    holdingYears,
    taxFreeYear,
    yearsUntilTaxFree: Math.max(0, taxFreeYear - currentYear),
    isExempt,
    exemptionReason,
    taxLiability,
    effectiveTaxRate,
    netProceeds,
    netProfit,
    yearlyProjection,
  }
}

/******************************************************************************
                              Components
******************************************************************************/

/** Exemption badge — shown when sale is tax-free. */
function ExemptionBadge(props: Readonly<{ reason: ExemptionReason }>) {
  const { reason } = props
  const { t } = useTranslation("advancedCalculators")
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-muted px-4 py-3">
      <CheckCircle2 className="h-5 w-5 shrink-0 text-foreground" />
      <div>
        <p className="text-sm font-semibold text-foreground">
          {t("speculationTax.taxFreeSale")}
        </p>
        <p className="text-xs text-muted-foreground">
          {t(`speculationTax.exemption.${reason}`, {
            amount: EUR_FORMATTER_0.format(FREIGRENZE),
          })}
        </p>
      </div>
    </div>
  )
}

/** Banner showing exemption status or taxable-sale warning. */
function TaxStatusBanner(
  props: Readonly<{
    isExempt: boolean
    exemptionReason: ExemptionReason | null
    holdingYears: number
    taxFreeYear: number
  }>,
) {
  const { isExempt, exemptionReason, holdingYears, taxFreeYear } = props
  const { t } = useTranslation("advancedCalculators")

  if (isExempt && exemptionReason) {
    return <ExemptionBadge reason={exemptionReason} />
  }

  const yearsLeft = 10 - holdingYears
  return (
    <div className="flex items-start gap-2 rounded-lg border border-border bg-muted px-4 py-3">
      <AlertTriangle className="h-5 w-5 shrink-0 text-foreground mt-0.5" />
      <div>
        <p className="text-sm font-semibold text-foreground">
          {t("speculationTax.taxableSale")}
        </p>
        <p className="text-xs text-muted-foreground">
          {t("speculationTax.taxableSaleBody", {
            count: yearsLeft,
            year: taxFreeYear,
          })}
        </p>
      </div>
    </div>
  )
}

/** Holding period summary — dates and optional tax-rate rows. */
function HoldingPeriodInfo(
  props: Readonly<{
    holdingYears: number
    taxFreeYear: number
    yearsUntilTaxFree: number
    isExempt: boolean
    effectiveTaxRate: number
    netTaxableGain: number
  }>,
) {
  const {
    holdingYears,
    taxFreeYear,
    yearsUntilTaxFree,
    isExempt,
    effectiveTaxRate,
    netTaxableGain,
  } = props
  const { t } = useTranslation("advancedCalculators")

  return (
    <div className="rounded-lg border p-4 space-y-1 text-sm">
      <div className="flex justify-between">
        <span className="text-muted-foreground">
          {t("speculationTax.holdingPeriod")}
        </span>
        <span className="font-medium">
          {t("shared.yearCount", { count: holdingYears })}
        </span>
      </div>
      <div className="flex justify-between">
        <span className="text-muted-foreground">
          {t("speculationTax.taxFreeFrom")}
        </span>
        <span className="font-medium">{taxFreeYear}</span>
      </div>
      {isExempt ? null : (
        <div className="flex justify-between">
          <span className="text-muted-foreground">
            {t("speculationTax.yearsUntilTaxFree")}
          </span>
          <span className="font-medium">
            {t("shared.yearCount", { count: yearsUntilTaxFree })}
          </span>
        </div>
      )}
      {isExempt || netTaxableGain <= 0 ? null : (
        <div className="flex justify-between">
          <span className="text-muted-foreground">
            {t("speculationTax.effectiveTaxRate")}
          </span>
          <span className="font-medium">
            {PERCENT_FORMATTER.format(effectiveTaxRate)}
          </span>
        </div>
      )}
    </div>
  )
}

/** Stacked bar chart of net proceeds vs tax liability over 12 years. */
function ProjectionChart(
  props: Readonly<{
    projection: CalculationResults["yearlyProjection"]
    taxFreeYear: number
    purchaseYear: number
  }>,
) {
  const { projection, taxFreeYear, purchaseYear } = props
  const { t } = useTranslation("advancedCalculators")

  const chartData = useMemo(
    () =>
      projection.map((p) => ({
        name: t("shared.yearShort", { year: p.holdingYears }),
        year: p.year,
        netProceeds: Math.round(p.netProceeds),
        taxLiability: Math.round(p.taxLiability),
      })),
    [projection, t],
  )

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart
        data={chartData}
        margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
      >
        <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
        <XAxis dataKey="name" tick={{ fontSize: 12 }} />
        <YAxis
          tick={{ fontSize: 12 }}
          tickFormatter={(v: number) => formatAxisTick(t, v)}
        />
        <Tooltip
          formatter={(value, name) => {
            const label = t(
              name === "netProceeds"
                ? "speculationTax.netProceeds"
                : "speculationTax.taxLiability",
            )
            return [CURRENCY_FORMATTER.format(Number(value)), label]
          }}
          labelFormatter={String}
        />
        <ReferenceLine
          x={t("shared.yearShort", { year: taxFreeYear - purchaseYear })}
          stroke="var(--chart-1)"
          strokeWidth={2}
          strokeDasharray="4 4"
          label={{
            value: t("speculationTax.taxFree"),
            position: "top",
            fontSize: 11,
          }}
        />
        <Bar
          dataKey="netProceeds"
          name="netProceeds"
          stackId="proceeds"
          fill="var(--chart-4)"
          fillOpacity={0.85}
        />
        <Bar
          dataKey="taxLiability"
          name="taxLiability"
          stackId="proceeds"
          fill="var(--chart-2)"
          fillOpacity={0.85}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Default component. Speculation tax calculator (§ 23 EStG). */
function SpeculationTaxCalculator({ className }: Readonly<IProps>) {
  const { t } = useTranslation("advancedCalculators")
  const [inputs, setInputs] = useState<CalculatorInputs>(DEFAULT_INPUTS)

  const results = useMemo(() => calculateSpeculationTax(inputs), [inputs])

  const updateInput = (
    key: keyof CalculatorInputs,
    value: string | boolean,
  ) => {
    setInputs((prev) => ({ ...prev, [key]: value }))
  }

  const handlePriceInput = (
    key: keyof CalculatorInputs,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const value = e.target.value.replace(/[^\d]/g, "")
    updateInput(key, value)
  }

  const handleReset = () => {
    setInputs(DEFAULT_INPUTS)
  }

  /** Format price input display value (localized, digits only). */
  const priceDisplay = (raw: string) =>
    raw ? formatNumber(Number.parseInt(raw, 10)) : ""

  return (
    <div className={cn("space-y-6", className)}>
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Input Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Scale className="h-5 w-5" />
              {t("speculationTax.title")}
            </CardTitle>
            <CardDescription>{t("speculationTax.description")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Purchase Details */}
            <div className="space-y-4">
              <h4 className="font-medium text-sm text-muted-foreground">
                {t("speculationTax.purchaseDetails")}
              </h4>
              <FormRow
                htmlFor="purchasePrice"
                label={t("shared.purchasePrice")}
              >
                <div className="relative">
                  <Euro className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="purchasePrice"
                    type="text"
                    inputMode="numeric"
                    placeholder={formatNumber(400_000)}
                    value={priceDisplay(inputs.purchasePrice)}
                    onChange={(e) => handlePriceInput("purchasePrice", e)}
                    className="pl-9"
                  />
                </div>
              </FormRow>
              <FormRow
                htmlFor="purchaseYear"
                label={t("speculationTax.purchaseYear")}
              >
                <Input
                  id="purchaseYear"
                  type="text"
                  inputMode="numeric"
                  placeholder="2020"
                  maxLength={4}
                  value={inputs.purchaseYear}
                  onChange={(e) =>
                    updateInput(
                      "purchaseYear",
                      e.target.value.replace(/[^\d]/g, ""),
                    )
                  }
                />
              </FormRow>
              <FormRow
                htmlFor="purchaseCosts"
                label={t("speculationTax.closingCosts")}
                optional
              >
                <div className="relative">
                  <Euro className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="purchaseCosts"
                    type="text"
                    inputMode="numeric"
                    placeholder={formatNumber(30_000)}
                    value={priceDisplay(inputs.purchaseCosts)}
                    onChange={(e) => handlePriceInput("purchaseCosts", e)}
                    className="pl-9"
                  />
                </div>
              </FormRow>
              <FormRow
                htmlFor="renovationCosts"
                label={t("speculationTax.renovationCosts")}
                optional
              >
                <div className="relative">
                  <Euro className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="renovationCosts"
                    type="text"
                    inputMode="numeric"
                    placeholder={formatNumber(20_000)}
                    value={priceDisplay(inputs.renovationCosts)}
                    onChange={(e) => handlePriceInput("renovationCosts", e)}
                    className="pl-9"
                  />
                </div>
              </FormRow>
            </div>

            <Separator />

            {/* Sale Details */}
            <div className="space-y-4">
              <h4 className="font-medium text-sm text-muted-foreground">
                {t("speculationTax.plannedSale")}
              </h4>
              <FormRow
                htmlFor="salePrice"
                label={t("speculationTax.salePrice")}
              >
                <div className="relative">
                  <Euro className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="salePrice"
                    type="text"
                    inputMode="numeric"
                    placeholder={formatNumber(500_000)}
                    value={priceDisplay(inputs.salePrice)}
                    onChange={(e) => handlePriceInput("salePrice", e)}
                    className="pl-9"
                  />
                </div>
              </FormRow>
              <FormRow
                htmlFor="sellingCosts"
                label={t("speculationTax.sellingCosts")}
                optional
                tooltip={t("speculationTax.sellingCostsTooltip")}
              >
                <div className="relative">
                  <Euro className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="sellingCosts"
                    type="text"
                    inputMode="numeric"
                    placeholder={formatNumber(15_000)}
                    value={priceDisplay(inputs.sellingCosts)}
                    onChange={(e) => handlePriceInput("sellingCosts", e)}
                    className="pl-9"
                  />
                </div>
              </FormRow>
            </div>

            <Separator />

            {/* Tax Settings */}
            <div className="space-y-4">
              <h4 className="font-medium text-sm text-muted-foreground">
                {t("speculationTax.taxProfile")}
              </h4>
              <FormRow
                htmlFor="marginalTaxRate"
                label={t("shared.marginalTaxRate")}
                tooltip={t("speculationTax.marginalTaxRateTooltip")}
              >
                <Input
                  id="marginalTaxRate"
                  type="number"
                  min="0"
                  max="45"
                  step="1"
                  value={inputs.marginalTaxRate}
                  onChange={(e) =>
                    updateInput("marginalTaxRate", e.target.value)
                  }
                />
              </FormRow>
              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
                <span className="text-sm leading-tight sm:w-48 sm:shrink-0">
                  {t("speculationTax.primaryResidence")}
                </span>
                <div className="flex items-center gap-3">
                  <Switch
                    id="isPrimaryResidence"
                    checked={inputs.isPrimaryResidence}
                    onCheckedChange={(checked) =>
                      updateInput("isPrimaryResidence", checked)
                    }
                  />
                  <label
                    htmlFor="isPrimaryResidence"
                    className="text-sm text-muted-foreground cursor-pointer"
                  >
                    {t("speculationTax.primaryResidenceHint")}
                  </label>
                </div>
              </div>
            </div>

            <Button variant="outline" onClick={handleReset} className="gap-2">
              <RefreshCw className="h-4 w-4" />
              {t("shared.reset")}
            </Button>
          </CardContent>
        </Card>

        {/* Results Section */}
        <Card>
          <CardHeader>
            <CardTitle>{t("speculationTax.resultTitle")}</CardTitle>
            <CardDescription>
              {t("speculationTax.resultDescription")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {results ? (
              <div className="space-y-6">
                <TaxStatusBanner
                  isExempt={results.isExempt}
                  exemptionReason={results.exemptionReason}
                  holdingYears={results.holdingYears}
                  taxFreeYear={results.taxFreeYear}
                />

                {/* Key Metrics */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <MetricCard
                    label={t("speculationTax.netTaxableGain")}
                    value={CURRENCY_FORMATTER.format(results.netTaxableGain)}
                    description={t("speculationTax.netTaxableGainNote")}
                    variant={results.netTaxableGain > 0 ? "warning" : "default"}
                  />
                  <MetricCard
                    label={t("speculationTax.taxLiability")}
                    value={CURRENCY_FORMATTER.format(results.taxLiability)}
                    description={
                      results.isExempt
                        ? t("speculationTax.exempt")
                        : t("shared.atMarginalRate", {
                            rate: formatRate(
                              parseNumber(inputs.marginalTaxRate),
                            ),
                          })
                    }
                    variant={results.taxLiability > 0 ? "danger" : "success"}
                  />
                  <MetricCard
                    label={t("speculationTax.netProceeds")}
                    value={CURRENCY_FORMATTER.format(results.netProceeds)}
                    description={t("speculationTax.netProceedsNote")}
                  />
                  <MetricCard
                    label={t("speculationTax.netProfit")}
                    value={CURRENCY_FORMATTER.format(results.netProfit)}
                    description={t("speculationTax.netProfitNote")}
                    variant={netProfitVariant(results.netProfit)}
                  />
                </div>

                <Separator />

                {/* Cost Breakdown */}
                <div className="space-y-2">
                  <h4 className="font-medium">
                    {t("speculationTax.costBreakdown")}
                  </h4>
                  <div className="rounded-lg border p-4 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span>{t("shared.purchasePrice")}</span>
                      <span>
                        {CURRENCY_FORMATTER.format(
                          parseNumber(inputs.purchasePrice),
                        )}
                      </span>
                    </div>
                    {parseNumber(inputs.purchaseCosts) > 0 && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>{t("speculationTax.plusClosingCosts")}</span>
                        <span>
                          {CURRENCY_FORMATTER.format(
                            parseNumber(inputs.purchaseCosts),
                          )}
                        </span>
                      </div>
                    )}
                    {parseNumber(inputs.renovationCosts) > 0 && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>{t("speculationTax.plusRenovationCosts")}</span>
                        <span>
                          {CURRENCY_FORMATTER.format(
                            parseNumber(inputs.renovationCosts),
                          )}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between font-medium border-t pt-2">
                      <span>{t("speculationTax.totalAcquisitionCost")}</span>
                      <span>
                        {CURRENCY_FORMATTER.format(
                          results.totalAcquisitionCost,
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between pt-2">
                      <span>{t("speculationTax.salePrice")}</span>
                      <span>
                        {CURRENCY_FORMATTER.format(
                          parseNumber(inputs.salePrice),
                        )}
                      </span>
                    </div>
                    {parseNumber(inputs.sellingCosts) > 0 && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>{t("speculationTax.minusSellingCosts")}</span>
                        <span>
                          {CURRENCY_FORMATTER.format(
                            parseNumber(inputs.sellingCosts),
                          )}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-muted-foreground">
                      <span>{t("speculationTax.minusTaxLiability")}</span>
                      <span>
                        {CURRENCY_FORMATTER.format(results.taxLiability)}
                      </span>
                    </div>
                    <div className="flex justify-between font-medium border-t pt-2">
                      <span>{t("speculationTax.netProceeds")}</span>
                      <span>
                        {CURRENCY_FORMATTER.format(results.netProceeds)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Holding Period Info */}
                <HoldingPeriodInfo
                  holdingYears={results.holdingYears}
                  taxFreeYear={results.taxFreeYear}
                  yearsUntilTaxFree={results.yearsUntilTaxFree}
                  isExempt={results.isExempt}
                  effectiveTaxRate={results.effectiveTaxRate}
                  netTaxableGain={results.netTaxableGain}
                />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Scale className="h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  <Trans
                    t={t}
                    i18nKey="speculationTax.empty"
                    components={{
                      b: <span className="font-medium text-foreground" />,
                    }}
                  />
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  {t("shared.resultsUpdate")}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 12-Year Projection Chart */}
      {results && (
        <Card>
          <CardHeader>
            <CardTitle>{t("speculationTax.projectionTitle")}</CardTitle>
            <CardDescription>
              {t("speculationTax.projectionDescription")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Chart Legend */}
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--chart-4)]" />
                <span>{t("speculationTax.netProceeds")}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--chart-2)]" />
                <span>{t("speculationTax.taxLiability")}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 border-2 border-dashed border-foreground" />
                <span>{t("speculationTax.threshold")}</span>
              </span>
            </div>

            <ProjectionChart
              projection={results.yearlyProjection}
              taxFreeYear={results.taxFreeYear}
              purchaseYear={Number.parseInt(inputs.purchaseYear, 10)}
            />

            <Separator />

            {/* Projection Table */}
            <div>
              <h4 className="font-medium text-sm text-muted-foreground mb-3">
                {t("speculationTax.yearByYear")}
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-muted-foreground">
                      <th className="py-2 text-left font-medium">
                        {t("speculationTax.holdingYear")}
                      </th>
                      <th className="py-2 text-left font-medium">
                        {t("speculationTax.calendarYear")}
                      </th>
                      <th className="py-2 text-right font-medium">
                        {t("speculationTax.taxLiability")}
                      </th>
                      <th className="py-2 text-right font-medium">
                        {t("speculationTax.netProceeds")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.yearlyProjection.map((row) => (
                      <tr
                        key={row.year}
                        className={cn(
                          "border-b",
                          row.holdingYears >= 10 && "bg-muted",
                        )}
                      >
                        <td className="py-2 font-medium">
                          {t("shared.year", { year: row.holdingYears })}
                          {row.holdingYears === 10 && (
                            <Badge className="ml-2">
                              <Check aria-hidden="true" />
                              {t("speculationTax.taxFree")}
                            </Badge>
                          )}
                        </td>
                        <td className="py-2 text-muted-foreground">
                          {row.year}
                        </td>
                        <td className="py-2 text-right">
                          {CURRENCY_FORMATTER.format(row.taxLiability)}
                        </td>
                        <td className="py-2 text-right font-medium">
                          {CURRENCY_FORMATTER.format(row.netProceeds)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <AssumptionsNote>{t("speculationTax.assumptions")}</AssumptionsNote>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SpeculationTaxCalculator }
