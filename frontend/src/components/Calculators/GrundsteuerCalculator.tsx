/**
 * Grundsteuer Calculator (Annual Property Tax)
 * Estimates German annual property tax under the 2025 reform across all three
 * state models: Federal (Bundesmodell), Bavaria (Flächenmodell), and
 * Baden-Württemberg (Bodenwertmodell).
 */

import { Home, RefreshCw } from "lucide-react"
import { useCallback, useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { DEFAULT_STATE_CODE } from "@/common/constants"
import { cn } from "@/common/utils"
import {
  EUR_FORMATTER_0,
  EUR_FORMATTER_2,
  formatNumber,
  formatRate,
} from "@/common/utils/formatters"
import { AssumptionsNote } from "@/components/Common/AssumptionsNote"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import {
  type AdvancedT,
  formatEuroFixed,
  formatPercentFixed,
} from "./common/advancedFormat"
import { FormRow } from "./common/FormRow"
import { MetricCard } from "./common/MetricCard"

/******************************************************************************
                              Types
******************************************************************************/

type StateModel = "federal" | "bavaria" | "bw"
type PropertyType = "efh" | "zwf" | "wohnung" | "other"
type StateKey =
  | "BW"
  | "BY"
  | "BE"
  | "BB"
  | "HB"
  | "HH"
  | "HE"
  | "MV"
  | "NI"
  | "NW"
  | "RP"
  | "SL"
  | "SN"
  | "ST"
  | "SH"
  | "TH"
/** City id: its English name, the key under grundsteuer.cities. */
type CityKey =
  | "Stuttgart"
  | "Mannheim"
  | "Karlsruhe"
  | "Freiburg"
  | "Munich"
  | "Nuremberg"
  | "Augsburg"
  | "Regensburg"
  | "Berlin"
  | "Potsdam"
  | "Cottbus"
  | "Bremen"
  | "Hamburg"
  | "Frankfurt"
  | "Wiesbaden"
  | "Kassel"
  | "Rostock"
  | "Schwerin"
  | "Hanover"
  | "Braunschweig"
  | "Cologne"
  | "Düsseldorf"
  | "Dortmund"
  | "Essen"
  | "Mainz"
  | "Koblenz"
  | "Saarbrücken"
  | "Leipzig"
  | "Dresden"
  | "Chemnitz"
  | "Magdeburg"
  | "Kiel"
  | "Lübeck"
  | "Erfurt"
  | "Jena"

interface CalculatorInputs {
  /** Federal state key e.g. "BY", "BW", "BE" */
  state: string
  propertyType: PropertyType
  /** Federal/BW: official Grundsteuerwert (€) */
  grundsteuerwert: string
  /** Bavaria: living area in sqm */
  livingArea: string
  /** Bavaria: land area in sqm */
  landArea: string
  /** BW: land area in sqm */
  bwLandArea: string
  /** BW: Bodenrichtwert in €/sqm */
  bodenrichtwert: string
  /** Municipality Hebesatz in % */
  hebesatz: string
  /** Optional: purchase price for cost-ratio metric */
  purchasePrice: string
}

interface CalculationResults {
  grundsteuerwert: number
  steuermesszahl: number
  grundsteuermessbetrag: number
  hebesatz: number
  annualTax: number
  quarterlyTax: number
  monthlyTax: number
  /** Ratio to purchase price, or null if not provided */
  ratioToPurchasePrice: number | null
  /** Model used for display */
  model: StateModel
  /** Scenario bars for city comparison chart */
  cityComparison: Array<{ city: CityKey; hebesatz: number; annualTax: number }>
}

interface IProps {
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const CURRENCY_FORMATTER = EUR_FORMATTER_0

const CURRENCY_DECIMAL_FORMATTER = EUR_FORMATTER_2

/** German federal states with their model type and Steuermesszahl (‰).
 * Names are under grundsteuer.states. */
const STATES: Array<{
  key: StateKey
  model: StateModel
  /** Steuermesszahl in ‰ for residential (federal/BW only) */
  messzahl: number
}> = [
  { key: "BW", model: "bw", messzahl: 1.3 },
  { key: "BY", model: "bavaria", messzahl: 0 },
  { key: "BE", model: "federal", messzahl: 0.31 },
  { key: "BB", model: "federal", messzahl: 0.31 },
  { key: "HB", model: "federal", messzahl: 0.31 },
  { key: "HH", model: "federal", messzahl: 0.31 },
  { key: "HE", model: "federal", messzahl: 0.31 },
  { key: "MV", model: "federal", messzahl: 0.31 },
  { key: "NI", model: "federal", messzahl: 0.34 },
  { key: "NW", model: "federal", messzahl: 0.31 },
  { key: "RP", model: "federal", messzahl: 0.31 },
  { key: "SL", model: "federal", messzahl: 0.64 },
  { key: "SN", model: "federal", messzahl: 0.36 },
  { key: "ST", model: "federal", messzahl: 0.31 },
  { key: "SH", model: "federal", messzahl: 0.31 },
  { key: "TH", model: "federal", messzahl: 0.31 },
]

/** Major city Hebesatz presets (%) — 2024/2025 values */
const CITY_PRESETS: Record<
  string,
  Array<{ city: CityKey; hebesatz: number }>
> = {
  BW: [
    { city: "Stuttgart", hebesatz: 520 },
    { city: "Mannheim", hebesatz: 600 },
    { city: "Karlsruhe", hebesatz: 580 },
    { city: "Freiburg", hebesatz: 600 },
  ],
  BY: [
    { city: "Munich", hebesatz: 535 },
    { city: "Nuremberg", hebesatz: 625 },
    { city: "Augsburg", hebesatz: 555 },
    { city: "Regensburg", hebesatz: 505 },
  ],
  BE: [{ city: "Berlin", hebesatz: 810 }],
  BB: [
    { city: "Potsdam", hebesatz: 565 },
    { city: "Cottbus", hebesatz: 545 },
  ],
  HB: [{ city: "Bremen", hebesatz: 695 }],
  HH: [{ city: "Hamburg", hebesatz: 750 }],
  HE: [
    { city: "Frankfurt", hebesatz: 660 },
    { city: "Wiesbaden", hebesatz: 560 },
    { city: "Kassel", hebesatz: 600 },
  ],
  MV: [
    { city: "Rostock", hebesatz: 550 },
    { city: "Schwerin", hebesatz: 540 },
  ],
  NI: [
    { city: "Hanover", hebesatz: 600 },
    { city: "Braunschweig", hebesatz: 580 },
  ],
  NW: [
    { city: "Cologne", hebesatz: 675 },
    { city: "Düsseldorf", hebesatz: 550 },
    { city: "Dortmund", hebesatz: 610 },
    { city: "Essen", hebesatz: 670 },
  ],
  RP: [
    { city: "Mainz", hebesatz: 530 },
    { city: "Koblenz", hebesatz: 490 },
  ],
  SL: [{ city: "Saarbrücken", hebesatz: 570 }],
  SN: [
    { city: "Leipzig", hebesatz: 650 },
    { city: "Dresden", hebesatz: 620 },
    { city: "Chemnitz", hebesatz: 600 },
  ],
  ST: [{ city: "Magdeburg", hebesatz: 530 }],
  SH: [
    { city: "Kiel", hebesatz: 545 },
    { city: "Lübeck", hebesatz: 580 },
  ],
  TH: [
    { city: "Erfurt", hebesatz: 575 },
    { city: "Jena", hebesatz: 555 },
  ],
}

/** Property types offered in the federal model, in menu order. */
const PROPERTY_TYPES: PropertyType[] = ["wohnung", "efh", "zwf", "other"]

/** Steuermesszahl for Eigentumswohnung is slightly higher in federal model */
const WOHNUNG_MESSZAHL_FEDERAL = 0.34

const DEFAULT_INPUTS: CalculatorInputs = {
  state: DEFAULT_STATE_CODE,
  propertyType: "wohnung",
  grundsteuerwert: "",
  livingArea: "",
  landArea: "",
  bwLandArea: "",
  bodenrichtwert: "",
  // The default state's first city (Berlin: 810).
  hebesatz: String(CITY_PRESETS[DEFAULT_STATE_CODE]?.[0]?.hebesatz ?? 500),
  purchasePrice: "",
}

/******************************************************************************
                              Functions
******************************************************************************/

function parseNumber(v: string): number {
  return Number.parseFloat(v.replace(/[^\d.-]/g, "")) || 0
}

const BAVARIA = STATES.find((s) => s.key === "BY") ?? STATES[0]

function getStateInfo(stateKey: string) {
  return STATES.find((s) => s.key === stateKey) ?? BAVARIA
}

/**
 * Bavaria Flächenmodell:
 *   Äquivalenzbetrag (building) = min(area, 100) × 0.04 + max(0, area-100) × 0.02
 *   Äquivalenzbetrag (land)     = min(area, 500) × 0.02 + max(0, area-500) × 0.01
 *   Grundsteuermessbetrag       = (äqB + äqL) × 1.0  (Messzahl = 100%)
 *   Annual tax                  = Grundsteuermessbetrag × Hebesatz / 100
 */
function calcBavaria(
  livingArea: number,
  landArea: number,
  hebesatz: number,
): Pick<
  CalculationResults,
  "grundsteuerwert" | "steuermesszahl" | "grundsteuermessbetrag" | "annualTax"
> {
  const aqBuilding =
    Math.min(livingArea, 100) * 0.04 + Math.max(0, livingArea - 100) * 0.02
  const aqLand =
    Math.min(landArea, 500) * 0.02 + Math.max(0, landArea - 500) * 0.01
  const messbetrag = aqBuilding + aqLand
  return {
    grundsteuerwert: 0,
    steuermesszahl: 1.0,
    grundsteuermessbetrag: messbetrag,
    annualTax: (messbetrag * hebesatz) / 100,
  }
}

/**
 * Baden-Württemberg Bodenwertmodell:
 *   Grundsteuerwert = land_area × bodenrichtwert × 1.0
 *   Steuermesszahl  = 1.3‰
 *   Messbetrag      = Grundsteuerwert × 1.3 / 1000
 *   Annual tax      = Messbetrag × Hebesatz / 100
 */
function calcBW(
  landArea: number,
  bodenrichtwert: number,
  hebesatz: number,
): Pick<
  CalculationResults,
  "grundsteuerwert" | "steuermesszahl" | "grundsteuermessbetrag" | "annualTax"
> {
  const gwert = landArea * bodenrichtwert
  const messzahl = 1.3
  const messbetrag = (gwert * messzahl) / 1000
  return {
    grundsteuerwert: gwert,
    steuermesszahl: messzahl,
    grundsteuermessbetrag: messbetrag,
    annualTax: (messbetrag * hebesatz) / 100,
  }
}

/**
 * Federal model (Bundesmodell — 14 states):
 *   Steuermesszahl = 0.34‰ for Wohnung, 0.31‰ (or state-specific) for others
 *   Messbetrag     = Grundsteuerwert × Messzahl / 1000
 *   Annual tax     = Messbetrag × Hebesatz / 100
 */
function calcFederal(
  grundsteuerwert: number,
  propertyType: PropertyType,
  stateMesszahl: number,
  hebesatz: number,
): Pick<
  CalculationResults,
  "grundsteuerwert" | "steuermesszahl" | "grundsteuermessbetrag" | "annualTax"
> {
  const messzahl =
    propertyType === "wohnung" ? WOHNUNG_MESSZAHL_FEDERAL : stateMesszahl
  const messbetrag = (grundsteuerwert * messzahl) / 1000
  return {
    grundsteuerwert,
    steuermesszahl: messzahl,
    grundsteuermessbetrag: messbetrag,
    annualTax: (messbetrag * hebesatz) / 100,
  }
}

/** Build city comparison bars from the state's city presets. */
function buildCityComparison(
  stateKey: string,
  messbetrag: number,
): CalculationResults["cityComparison"] {
  const presets = CITY_PRESETS[stateKey] ?? []
  // messbetrag is model-agnostic: it encodes all area/value inputs, so the
  // same formula applies regardless of whether the state uses the federal,
  // Bavaria, or BW model.
  return presets.map((p) => ({
    city: p.city,
    hebesatz: p.hebesatz,
    annualTax: (messbetrag * p.hebesatz) / 100,
  }))
}

/** Main calculation — returns null when required inputs are missing. */
function calculateGrundsteuer(
  inputs: CalculatorInputs,
): CalculationResults | null {
  const stateInfo = getStateInfo(inputs.state)
  const hebesatz = parseNumber(inputs.hebesatz)
  if (hebesatz <= 0) return null

  let core: Pick<
    CalculationResults,
    "grundsteuerwert" | "steuermesszahl" | "grundsteuermessbetrag" | "annualTax"
  > | null = null

  if (stateInfo.model === "bavaria") {
    const living = parseNumber(inputs.livingArea)
    const land = parseNumber(inputs.landArea)
    if (living <= 0) return null
    core = calcBavaria(living, land, hebesatz)
  } else if (stateInfo.model === "bw") {
    const bwLand = parseNumber(inputs.bwLandArea)
    const boden = parseNumber(inputs.bodenrichtwert)
    if (bwLand <= 0 || boden <= 0) return null
    core = calcBW(bwLand, boden, hebesatz)
  } else {
    const gwert = parseNumber(inputs.grundsteuerwert)
    if (gwert <= 0) return null
    core = calcFederal(gwert, inputs.propertyType, stateInfo.messzahl, hebesatz)
  }

  if (!core) return null

  const purchase = parseNumber(inputs.purchasePrice)
  const ratioToPurchasePrice = purchase > 0 ? core.annualTax / purchase : null

  const cityComparison = buildCityComparison(
    inputs.state,
    core.grundsteuermessbetrag,
  )

  return {
    ...core,
    hebesatz,
    quarterlyTax: core.annualTax / 4,
    monthlyTax: core.annualTax / 12,
    ratioToPurchasePrice,
    model: stateInfo.model,
    cityComparison,
  }
}

/******************************************************************************
                              Components
******************************************************************************/

/** Badge showing which Grundsteuer model applies to the selected state. */
function ModelBadge(props: Readonly<{ label: string }>) {
  const { label } = props
  return (
    <div className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1">
      <Home className="h-3.5 w-3.5 text-muted-foreground" />
      <span className="text-xs font-medium text-foreground">{label}</span>
    </div>
  )
}

/** City Hebesatz comparison bar chart. */
function CityComparisonChart(
  props: Readonly<{
    data: CalculationResults["cityComparison"]
    selectedHebesatz: number
  }>,
) {
  const { data, selectedHebesatz } = props
  const { t } = useTranslation("advancedCalculators")
  if (data.length === 0) return null

  const chartData = data.map((row) => ({
    ...row,
    name: t(`grundsteuer.cities.${row.city}`),
  }))

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart
        data={chartData}
        margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
      >
        <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
        <YAxis
          tick={{ fontSize: 11 }}
          tickFormatter={(v: number) => CURRENCY_FORMATTER.format(v)}
        />
        <Tooltip
          formatter={(value) => [
            CURRENCY_DECIMAL_FORMATTER.format(Number(value)),
            t("grundsteuer.annualTax"),
          ]}
        />
        <Bar dataKey="annualTax" radius={[3, 3, 0, 0]}>
          {data.map((entry) => (
            <Cell
              key={entry.city}
              fill={
                entry.hebesatz === selectedHebesatz
                  ? "var(--chart-4)"
                  : "var(--chart-2)"
              }
              fillOpacity={0.85}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Input fields that vary by state model. */
function ModelInputs(
  props: Readonly<{
    inputs: CalculatorInputs
    stateModel: StateModel
    onUpdate: (key: keyof CalculatorInputs, value: string) => void
  }>,
) {
  const { inputs, stateModel, onUpdate } = props
  const { t } = useTranslation("advancedCalculators")

  if (stateModel === "bavaria") {
    return (
      <>
        <FormRow
          htmlFor="livingArea"
          label={t("grundsteuer.livingArea")}
          tooltip={t("grundsteuer.livingAreaTooltip")}
        >
          <Input
            id="livingArea"
            type="number"
            min="1"
            step="1"
            placeholder="80"
            value={inputs.livingArea}
            onChange={(e) => onUpdate("livingArea", e.target.value)}
          />
        </FormRow>
        <FormRow
          htmlFor="landArea"
          label={t("grundsteuer.landArea")}
          optional
          tooltip={t("grundsteuer.landAreaTooltip")}
        >
          <Input
            id="landArea"
            type="number"
            min="0"
            step="1"
            placeholder="200"
            value={inputs.landArea}
            onChange={(e) => onUpdate("landArea", e.target.value)}
          />
        </FormRow>
      </>
    )
  }

  if (stateModel === "bw") {
    return (
      <>
        <FormRow
          htmlFor="bwLandArea"
          label={t("grundsteuer.landArea")}
          tooltip={t("grundsteuer.bwLandAreaTooltip")}
        >
          <Input
            id="bwLandArea"
            type="number"
            min="1"
            step="1"
            placeholder="300"
            value={inputs.bwLandArea}
            onChange={(e) => onUpdate("bwLandArea", e.target.value)}
          />
        </FormRow>
        <FormRow
          htmlFor="bodenrichtwert"
          label={t("grundsteuer.bodenrichtwert")}
          tooltip={t("grundsteuer.bodenrichtwertTooltip")}
        >
          <Input
            id="bodenrichtwert"
            type="number"
            min="1"
            step="1"
            placeholder="500"
            value={inputs.bodenrichtwert}
            onChange={(e) => onUpdate("bodenrichtwert", e.target.value)}
          />
        </FormRow>
      </>
    )
  }

  // Federal model
  return (
    <FormRow
      htmlFor="grundsteuerwert"
      label={t("grundsteuer.grundsteuerwert")}
      tooltip={t("grundsteuer.grundsteuerwertTooltip")}
    >
      <Input
        id="grundsteuerwert"
        type="number"
        min="1"
        step="100"
        placeholder="50000"
        value={inputs.grundsteuerwert}
        onChange={(e) => onUpdate("grundsteuerwert", e.target.value)}
      />
    </FormRow>
  )
}

/** Hebesatz as shown: 810 -> "810%" / "810 %". */
function formatHebesatz(hebesatz: number): string {
  return formatRate(hebesatz)
}

/** One label/value line of the calculation breakdown. */
function BreakdownRow(props: Readonly<{ label: string; value: string }>) {
  const { label, value } = props
  return (
    <div className="flex justify-between text-muted-foreground">
      <span>{label}</span>
      <span>{value}</span>
    </div>
  )
}

/** Step-by-step calculation, per state model. */
function CalculationBreakdown(
  props: Readonly<{ results: CalculationResults; t: AdvancedT }>,
) {
  const { results, t } = props
  const messbetrag = formatEuroFixed(results.grundsteuermessbetrag, 4)
  const hebesatz = (
    <BreakdownRow
      label={t("grundsteuer.hebesatzRow")}
      value={formatHebesatz(results.hebesatz)}
    />
  )

  return (
    <div className="space-y-2">
      <h4 className="font-medium text-sm">{t("grundsteuer.breakdown")}</h4>
      <div className="rounded-lg border p-4 space-y-2 text-sm">
        {results.model === "bavaria" ? (
          <>
            <BreakdownRow
              label={t("grundsteuer.aequivalenzbetrag")}
              value={messbetrag}
            />
            {hebesatz}
          </>
        ) : (
          <>
            <BreakdownRow
              label={t("grundsteuer.grundsteuerwertRow")}
              value={CURRENCY_FORMATTER.format(results.grundsteuerwert)}
            />
            <BreakdownRow
              label={t("grundsteuer.steuermesszahl")}
              value={t("shared.perMille", {
                value: formatNumber(results.steuermesszahl),
              })}
            />
            <BreakdownRow
              label={t("grundsteuer.grundsteuermessbetrag")}
              value={messbetrag}
            />
            {hebesatz}
          </>
        )}
        <div className="flex justify-between font-medium border-t pt-2">
          <span>{t("grundsteuer.annualGrundsteuer")}</span>
          <span>{CURRENCY_DECIMAL_FORMATTER.format(results.annualTax)}</span>
        </div>
      </div>
    </div>
  )
}

/** Key figures, breakdown and model facts of an estimate. */
function TaxResults(
  props: Readonly<{ results: CalculationResults; t: AdvancedT }>,
) {
  const { results, t } = props
  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid gap-4 sm:grid-cols-2">
        <MetricCard
          label={t("grundsteuer.annualGrundsteuer")}
          value={CURRENCY_DECIMAL_FORMATTER.format(results.annualTax)}
          description={t("grundsteuer.annualGrundsteuerNote")}
          variant="warning"
        />
        <MetricCard
          label={t("grundsteuer.quarterly")}
          value={CURRENCY_DECIMAL_FORMATTER.format(results.quarterlyTax)}
          description={t("grundsteuer.quarterlyNote")}
        />
        <MetricCard
          label={t("grundsteuer.monthly")}
          value={CURRENCY_DECIMAL_FORMATTER.format(results.monthlyTax)}
          description={t("grundsteuer.monthlyNote")}
        />
        {results.ratioToPurchasePrice === null ? (
          <MetricCard
            label={t("grundsteuer.average")}
            value={t("grundsteuer.averageValue", {
              amount: CURRENCY_FORMATTER.format(700),
            })}
            description={t("grundsteuer.averageNote")}
          />
        ) : (
          <MetricCard
            label={t("grundsteuer.ratio")}
            value={formatPercentFixed(results.ratioToPurchasePrice, 3)}
            description={t("grundsteuer.ratioNote")}
          />
        )}
      </div>

      <Separator />

      <CalculationBreakdown results={results} t={t} />

      {/* Model Info */}
      <div className="rounded-lg border p-3 text-sm space-y-1">
        <div className="flex justify-between">
          <span className="text-muted-foreground">
            {t("grundsteuer.stateModel")}
          </span>
          <span className="font-medium">
            {t(`grundsteuer.modelLabel.${results.model}`)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">
            {t("grundsteuer.paymentSchedule")}
          </span>
          <span>{t("grundsteuer.paymentScheduleValue")}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">
            {t("grundsteuer.reform")}
          </span>
          <span>{t("grundsteuer.reformValue")}</span>
        </div>
      </div>
    </div>
  )
}

/** Chart and table of the same property's tax in the state's major cities. */
function CityComparisonCard(
  props: Readonly<{
    results: CalculationResults
    stateKey: StateKey
    t: AdvancedT
  }>,
) {
  const { results, stateKey, t } = props
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("grundsteuer.comparisonTitle")}</CardTitle>
        <CardDescription>
          {t("grundsteuer.comparisonDescription", {
            state: t(`grundsteuer.states.${stateKey}`),
          })}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <CityComparisonChart
          data={results.cityComparison}
          selectedHebesatz={results.hebesatz}
        />

        <Separator />

        {/* Hebesatz Reference Table */}
        <div>
          <h4 className="font-medium text-sm text-muted-foreground mb-3">
            {t("grundsteuer.referenceTable")}
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="py-2 text-left font-medium">
                    {t("grundsteuer.city")}
                  </th>
                  <th className="py-2 text-right font-medium">
                    {t("grundsteuer.hebesatz")}
                  </th>
                  <th className="py-2 text-right font-medium">
                    {t("grundsteuer.perYear")}
                  </th>
                  <th className="py-2 text-right font-medium">
                    {t("grundsteuer.perMonth")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {results.cityComparison.map((row) => (
                  <tr
                    key={row.city}
                    className={cn(
                      "border-b",
                      row.hebesatz === results.hebesatz &&
                        "bg-muted font-medium",
                    )}
                  >
                    <td className="py-2">
                      {t(`grundsteuer.cities.${row.city}`)}
                    </td>
                    <td className="py-2 text-right">
                      {formatHebesatz(row.hebesatz)}
                    </td>
                    <td className="py-2 text-right">
                      {CURRENCY_DECIMAL_FORMATTER.format(row.annualTax)}
                    </td>
                    <td className="py-2 text-right text-muted-foreground">
                      {CURRENCY_DECIMAL_FORMATTER.format(row.annualTax / 12)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <AssumptionsNote>{t("grundsteuer.assumptions")}</AssumptionsNote>
      </CardContent>
    </Card>
  )
}

/** Default component. Annual property tax calculator (Grundsteuer). */
function GrundsteuerCalculator({ className }: Readonly<IProps>) {
  const { t } = useTranslation("advancedCalculators")
  const [inputs, setInputs] = useState<CalculatorInputs>(DEFAULT_INPUTS)

  const stateInfo = useMemo(() => getStateInfo(inputs.state), [inputs.state])
  const results = useMemo(() => calculateGrundsteuer(inputs), [inputs])

  const updateInput = useCallback(
    (key: keyof CalculatorInputs, value: string) => {
      setInputs((prev) => ({ ...prev, [key]: value }))
    },
    [],
  )

  const handleStateChange = useCallback((value: string) => {
    const presets = CITY_PRESETS[value]
    const defaultHebesatz =
      presets && presets.length > 0 ? String(presets[0].hebesatz) : "500"
    setInputs((prev) => ({
      ...prev,
      state: value,
      hebesatz: defaultHebesatz,
      // Clear model-specific fields on state change
      grundsteuerwert: "",
      livingArea: "",
      landArea: "",
      bwLandArea: "",
      bodenrichtwert: "",
    }))
  }, [])

  const handleReset = useCallback(() => {
    setInputs(DEFAULT_INPUTS)
  }, [])

  return (
    <div className={cn("space-y-6", className)}>
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Input Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Home className="h-5 w-5" />
              {t("grundsteuer.title")}
            </CardTitle>
            <CardDescription>{t("grundsteuer.description")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Location & Model */}
            <div className="space-y-4">
              <h4 className="font-medium text-sm text-muted-foreground">
                {t("grundsteuer.location")}
              </h4>
              <FormRow htmlFor="state" label={t("grundsteuer.federalState")}>
                <Select value={inputs.state} onValueChange={handleStateChange}>
                  <SelectTrigger id="state">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATES.map((s) => (
                      <SelectItem key={s.key} value={s.key}>
                        {t(`grundsteuer.states.${s.key}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormRow>

              <ModelBadge
                label={t(`grundsteuer.modelBadge.${stateInfo.model}`, {
                  messzahl: t("shared.perMille", {
                    value: formatNumber(stateInfo.messzahl),
                  }),
                })}
              />

              {stateInfo.model === "federal" && (
                <FormRow
                  htmlFor="propertyType"
                  label={t("grundsteuer.propertyType")}
                >
                  <Select
                    value={inputs.propertyType}
                    onValueChange={(v) => updateInput("propertyType", v)}
                  >
                    <SelectTrigger id="propertyType">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PROPERTY_TYPES.map((type) => (
                        <SelectItem key={type} value={type}>
                          {t(`grundsteuer.propertyTypes.${type}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormRow>
              )}
            </div>

            <Separator />

            {/* Model-Specific Inputs */}
            <div className="space-y-4">
              <h4 className="font-medium text-sm text-muted-foreground">
                {t("grundsteuer.propertyDetails")}
              </h4>
              <ModelInputs
                inputs={inputs}
                stateModel={stateInfo.model}
                onUpdate={updateInput}
              />
            </div>

            <Separator />

            {/* Hebesatz */}
            <div className="space-y-4">
              <h4 className="font-medium text-sm text-muted-foreground">
                {t("grundsteuer.municipality")}
              </h4>
              <FormRow
                htmlFor="hebesatz"
                label={t("grundsteuer.hebesatz")}
                tooltip={t("grundsteuer.hebesatzTooltip")}
              >
                <Input
                  id="hebesatz"
                  type="number"
                  min="1"
                  step="5"
                  placeholder="535"
                  value={inputs.hebesatz}
                  onChange={(e) => updateInput("hebesatz", e.target.value)}
                />
              </FormRow>

              {/* City preset buttons */}
              {CITY_PRESETS[inputs.state] && (
                <div className="flex flex-wrap gap-2">
                  {CITY_PRESETS[inputs.state].map((p) => (
                    <button
                      key={p.city}
                      type="button"
                      onClick={() =>
                        updateInput("hebesatz", String(p.hebesatz))
                      }
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs transition-colors",
                        inputs.hebesatz === String(p.hebesatz)
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/30 text-muted-foreground hover:border-primary hover:text-foreground",
                      )}
                    >
                      {t("grundsteuer.cityPreset", {
                        city: t(`grundsteuer.cities.${p.city}`),
                        rate: formatHebesatz(p.hebesatz),
                      })}
                    </button>
                  ))}
                </div>
              )}

              <FormRow
                htmlFor="purchasePrice"
                label={t("shared.purchasePrice")}
                optional
                tooltip={t("grundsteuer.purchasePriceTooltip")}
              >
                <Input
                  id="purchasePrice"
                  type="number"
                  min="0"
                  step="1000"
                  placeholder="400000"
                  value={inputs.purchasePrice}
                  onChange={(e) => updateInput("purchasePrice", e.target.value)}
                />
              </FormRow>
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
            <CardTitle>{t("grundsteuer.resultTitle")}</CardTitle>
            <CardDescription>
              {t("grundsteuer.resultDescription")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {results ? (
              <TaxResults results={results} t={t} />
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Home className="h-12 w-12 text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  {t(`grundsteuer.empty.${stateInfo.model}`)}
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  {t("shared.resultsUpdate")}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* City Comparison Chart */}
      {results && results.cityComparison.length > 0 && (
        <CityComparisonCard results={results} stateKey={stateInfo.key} t={t} />
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { GrundsteuerCalculator }
