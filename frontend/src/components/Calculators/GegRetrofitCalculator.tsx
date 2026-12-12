/**
 * Energy Retrofit Cost Estimator
 * Estimates energy upgrade costs from a property's Energieausweis energy class
 * and key characteristics. Since 29 July 2026 the building energy law is the
 * Gebäudemodernisierungsgesetz (GModG, formerly GEG): the only retrofit duties
 * left are insulating an uninsulated top floor ceiling (or the roof above it)
 * and uninsulated heating pipes in unheated rooms. Everything else is optional.
 */

import { Info, RefreshCw, Zap } from "lucide-react"
import { useMemo, useState } from "react"
import { Trans, useTranslation } from "react-i18next"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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
import type { AdvancedT } from "./common/advancedFormat"
import { FormRow } from "./common/FormRow"
import { MetricCard } from "./common/MetricCard"

/******************************************************************************
                              Types
******************************************************************************/

type EnergyClass = "A+" | "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H"
type BuildingType = "einfamilienhaus" | "mehrfamilienhaus" | "eigentumswohnung"
type BuildingYearBracket =
  | "pre1950"
  | "1950-1978"
  | "1979-1994"
  | "1995-2009"
  | "2010plus"
type HeatingSystem = "gas" | "oil" | "heatpump" | "district" | "other"
type UpgradeId =
  | "topFloor"
  | "windowsTriple"
  | "windows"
  | "facade"
  | "basement"
  | "heatPump"
  | "electrical"
type SourceId =
  | "topFloor"
  | "fraunhofer"
  | "bdew"
  | "dena"
  | "beg"
  | "denaRoadmap"

interface CalculatorInputs {
  energyClass: EnergyClass
  sizeSqm: string
  buildingType: BuildingType
  buildingYearBracket: BuildingYearBracket
  heatingSystem: HeatingSystem
}

interface UpgradeEstimate {
  /** Key under gegRetrofit.upgrades. */
  id: UpgradeId
  /** True only for a GModG retrofit duty; everything else is optional. */
  legalDuty: boolean
  costMinPerSqm: number
  costMaxPerSqm: number
  subsidyRate: number // fraction 0–1
  /** Key under gegRetrofit.sources. */
  source: SourceId
}

interface RetrofitResults {
  upgrades: Array<
    UpgradeEstimate & {
      grossMin: number
      grossMax: number
      netMin: number
      netMax: number
      subsidyAmount: number
    }
  >
  totalGrossMin: number
  totalGrossMax: number
  totalSubsidy: number
  totalNetMin: number
  totalNetMax: number
  monthlyAmortMin: number
  monthlyAmortMax: number
  chartData: Array<{ id: UpgradeId; gross: number; net: number }>
}

interface IProps {
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const EUR = EUR_FORMATTER_0

// Amortisation period in years (standard for energy upgrades)
const AMORT_YEARS = 20

// BEG base rates from 21 July 2026 (owner-occupier bonuses not included)
const ENVELOPE_SUBSIDY = 0.15
const HEAT_PUMP_SUBSIDY = 0.3

const DEFAULT_INPUTS: CalculatorInputs = {
  energyClass: "F",
  sizeSqm: "",
  buildingType: "eigentumswohnung",
  buildingYearBracket: "1950-1978",
  heatingSystem: "gas",
}

/**
 * Upgrades to budget for per energy class.
 * Cost data sourced from BDEW, Fraunhofer ISE, dena Renovation Roadmap 2023–2024.
 * Subsidy rates are the BEG base rates from 21 July 2026: 15% for the building
 * envelope (BEG EM), 30% for a heat pump. Measures that fulfil a legal duty
 * are not funded. Owner-occupier bonuses are left out.
 */
const UPGRADE_RULES: Record<
  EnergyClass,
  Array<UpgradeEstimate & { skipForHeating?: HeatingSystem[] }>
> = {
  "A+": [],
  A: [],
  B: [],
  C: [
    {
      id: "topFloor",
      legalDuty: true,
      costMinPerSqm: 20,
      costMaxPerSqm: 60,
      subsidyRate: 0,
      source: "topFloor",
    },
  ],
  D: [
    {
      id: "topFloor",
      legalDuty: true,
      costMinPerSqm: 20,
      costMaxPerSqm: 60,
      subsidyRate: 0,
      source: "topFloor",
    },
    {
      id: "windowsTriple",
      legalDuty: false,
      costMinPerSqm: 40,
      costMaxPerSqm: 90,
      subsidyRate: ENVELOPE_SUBSIDY,
      source: "fraunhofer",
    },
  ],
  E: [
    {
      id: "topFloor",
      legalDuty: true,
      costMinPerSqm: 20,
      costMaxPerSqm: 60,
      subsidyRate: 0,
      source: "topFloor",
    },
    {
      id: "facade",
      legalDuty: false,
      costMinPerSqm: 80,
      costMaxPerSqm: 200,
      subsidyRate: ENVELOPE_SUBSIDY,
      source: "bdew",
    },
    {
      id: "windows",
      legalDuty: false,
      costMinPerSqm: 40,
      costMaxPerSqm: 90,
      subsidyRate: ENVELOPE_SUBSIDY,
      source: "fraunhofer",
    },
  ],
  F: [
    {
      id: "topFloor",
      legalDuty: true,
      costMinPerSqm: 20,
      costMaxPerSqm: 60,
      subsidyRate: 0,
      source: "topFloor",
    },
    {
      id: "facade",
      legalDuty: false,
      costMinPerSqm: 80,
      costMaxPerSqm: 200,
      subsidyRate: ENVELOPE_SUBSIDY,
      source: "bdew",
    },
    {
      id: "windows",
      legalDuty: false,
      costMinPerSqm: 40,
      costMaxPerSqm: 90,
      subsidyRate: ENVELOPE_SUBSIDY,
      source: "fraunhofer",
    },
    {
      id: "heatPump",
      legalDuty: false,
      costMinPerSqm: 80,
      costMaxPerSqm: 150,
      subsidyRate: HEAT_PUMP_SUBSIDY,
      source: "beg",
      skipForHeating: ["heatpump", "district"],
    },
  ],
  G: [
    {
      id: "topFloor",
      legalDuty: true,
      costMinPerSqm: 20,
      costMaxPerSqm: 60,
      subsidyRate: 0,
      source: "topFloor",
    },
    {
      id: "facade",
      legalDuty: false,
      costMinPerSqm: 80,
      costMaxPerSqm: 200,
      subsidyRate: ENVELOPE_SUBSIDY,
      source: "bdew",
    },
    {
      id: "basement",
      legalDuty: false,
      costMinPerSqm: 15,
      costMaxPerSqm: 40,
      subsidyRate: ENVELOPE_SUBSIDY,
      source: "dena",
    },
    {
      id: "windows",
      legalDuty: false,
      costMinPerSqm: 40,
      costMaxPerSqm: 90,
      subsidyRate: ENVELOPE_SUBSIDY,
      source: "fraunhofer",
    },
    {
      id: "heatPump",
      legalDuty: false,
      costMinPerSqm: 80,
      costMaxPerSqm: 150,
      subsidyRate: HEAT_PUMP_SUBSIDY,
      source: "beg",
      skipForHeating: ["heatpump", "district"],
    },
  ],
  H: [
    {
      id: "topFloor",
      legalDuty: true,
      costMinPerSqm: 20,
      costMaxPerSqm: 60,
      subsidyRate: 0,
      source: "topFloor",
    },
    {
      id: "facade",
      legalDuty: false,
      costMinPerSqm: 100,
      costMaxPerSqm: 220,
      subsidyRate: ENVELOPE_SUBSIDY,
      source: "bdew",
    },
    {
      id: "basement",
      legalDuty: false,
      costMinPerSqm: 15,
      costMaxPerSqm: 40,
      subsidyRate: ENVELOPE_SUBSIDY,
      source: "dena",
    },
    {
      id: "windows",
      legalDuty: false,
      costMinPerSqm: 40,
      costMaxPerSqm: 100,
      subsidyRate: ENVELOPE_SUBSIDY,
      source: "fraunhofer",
    },
    {
      id: "heatPump",
      legalDuty: false,
      costMinPerSqm: 80,
      costMaxPerSqm: 160,
      subsidyRate: HEAT_PUMP_SUBSIDY,
      source: "beg",
      skipForHeating: ["heatpump", "district"],
    },
    {
      id: "electrical",
      legalDuty: false,
      costMinPerSqm: 20,
      costMaxPerSqm: 50,
      subsidyRate: 0,
      source: "denaRoadmap",
    },
  ],
}

// Older buildings have higher per-m² costs due to more complex retrofitting
const AGE_MULTIPLIER: Record<BuildingYearBracket, number> = {
  pre1950: 1.4,
  "1950-1978": 1.25,
  "1979-1994": 1.1,
  "1995-2009": 1,
  "2010plus": 0.85,
}

// Mehrfamilienhaus benefits from scale — lower per-m² cost
const TYPE_MULTIPLIER: Record<BuildingType, number> = {
  einfamilienhaus: 1.1,
  mehrfamilienhaus: 0.85,
  eigentumswohnung: 1,
}

const BUILDING_TYPES = Object.keys(TYPE_MULTIPLIER) as BuildingType[]

const HEATING_SYSTEMS: HeatingSystem[] = [
  "gas",
  "oil",
  "heatpump",
  "district",
  "other",
]

const YEAR_BRACKETS = Object.keys(AGE_MULTIPLIER) as BuildingYearBracket[]

/** Educational columns (keys gegRetrofit.<id>Title / <id>Body). */
const EDU_SECTIONS = ["eduLaw", "eduBoiler", "eduSubsidy"] as const

const ENERGY_CLASSES: EnergyClass[] = [
  "A+",
  "A",
  "B",
  "C",
  "D",
  "E",
  "F",
  "G",
  "H",
]

/******************************************************************************
                              Functions
******************************************************************************/

/** Calculate energy retrofit cost estimates. Returns null when size is missing. */
function calculateGegCosts(inputs: CalculatorInputs): RetrofitResults | null {
  const sizeSqm = Number.parseFloat(inputs.sizeSqm.replace(/[^\d.]/g, "")) || 0
  if (!sizeSqm) return null

  const ageMult = AGE_MULTIPLIER[inputs.buildingYearBracket]
  const typeMult = TYPE_MULTIPLIER[inputs.buildingType]

  const rawUpgrades = UPGRADE_RULES[inputs.energyClass].filter((u) => {
    if (u.skipForHeating?.includes(inputs.heatingSystem)) return false
    return true
  })

  const upgrades = rawUpgrades.map((u) => {
    const adjMin = u.costMinPerSqm * ageMult * typeMult
    const adjMax = u.costMaxPerSqm * ageMult * typeMult
    const grossMin = Math.round(adjMin * sizeSqm)
    const grossMax = Math.round(adjMax * sizeSqm)
    const avgGross = (grossMin + grossMax) / 2
    const subsidyAmount = Math.round(avgGross * u.subsidyRate)
    const netMin = Math.max(0, grossMin - subsidyAmount)
    const netMax = Math.max(0, grossMax - subsidyAmount)
    return { ...u, grossMin, grossMax, netMin, netMax, subsidyAmount }
  })

  const totalGrossMin = upgrades.reduce((s, u) => s + u.grossMin, 0)
  const totalGrossMax = upgrades.reduce((s, u) => s + u.grossMax, 0)
  const totalSubsidy = upgrades.reduce((s, u) => s + u.subsidyAmount, 0)
  const totalNetMin = upgrades.reduce((s, u) => s + u.netMin, 0)
  const totalNetMax = upgrades.reduce((s, u) => s + u.netMax, 0)

  const monthlyAmortMin = Math.round(totalNetMin / (AMORT_YEARS * 12))
  const monthlyAmortMax = Math.round(totalNetMax / (AMORT_YEARS * 12))

  const chartData = upgrades.map((u) => ({
    id: u.id,
    gross: Math.round((u.grossMin + u.grossMax) / 2),
    net: Math.round((u.netMin + u.netMax) / 2),
  }))

  return {
    upgrades,
    totalGrossMin,
    totalGrossMax,
    totalSubsidy,
    totalNetMin,
    totalNetMax,
    monthlyAmortMin,
    monthlyAmortMax,
    chartData,
  }
}

/** Map energy class to a severity variant for display. */
function energyClassVariant(
  ec: EnergyClass,
): "success" | "warning" | "danger" | "default" {
  if (ec === "A+" || ec === "A" || ec === "B") return "success"
  if (ec === "C" || ec === "D") return "default"
  if (ec === "E") return "warning"
  return "danger"
}

/** Chart label for an upgrade, cut to 18 characters. */
function chartLabel(name: string): string {
  return name.length > 18 ? `${name.slice(0, 18)}…` : name
}

/** Select option text for an energy class, with a hint at both ends. */
function energyClassLabel(t: AdvancedT, ec: EnergyClass): string {
  if (ec === "H")
    return t("gegRetrofit.energyClassHighest", { energyClass: ec })
  if (ec === "A+")
    return t("gegRetrofit.energyClassLowest", { energyClass: ec })
  return ec
}

/** "Legal duty if uninsulated · 15% BEG subsidy · source" under an upgrade. */
function upgradeMeta(t: AdvancedT, u: UpgradeEstimate): string {
  return t("gegRetrofit.upgradeMeta", {
    duty: t(u.legalDuty ? "gegRetrofit.legalDuty" : "gegRetrofit.optional"),
    subsidy:
      u.subsidyRate > 0
        ? t("gegRetrofit.subsidyRate", {
            rate: formatRate(Math.round(u.subsidyRate * 100)),
          })
        : t("gegRetrofit.noSubsidy"),
    source: t(`gegRetrofit.sources.${u.source}`),
  })
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Energy retrofit cost estimator. */
function GegRetrofitCalculator(props: Readonly<IProps>) {
  const { className } = props
  const { t } = useTranslation("advancedCalculators")
  const [inputs, setInputs] = useState<CalculatorInputs>(DEFAULT_INPUTS)

  const results = useMemo(() => calculateGegCosts(inputs), [inputs])

  function handleReset() {
    setInputs(DEFAULT_INPUTS)
  }

  const hasUpgrades = results !== null && results.upgrades.length > 0

  function renderResults() {
    if (results === null) {
      return (
        <Card className="flex min-h-[200px] items-center justify-center">
          <p className="text-sm text-muted-foreground">
            {t("gegRetrofit.empty")}
          </p>
        </Card>
      )
    }
    if (!hasUpgrades) {
      return (
        <MetricCard
          label={t("gegRetrofit.noUpgrades", {
            energyClass: inputs.energyClass,
          })}
          value={EUR.format(0)}
          description={t("gegRetrofit.noUpgradesNote")}
          variant="success"
        />
      )
    }
    return (
      <>
        {/* Summary KPIs */}
        <div className="grid grid-cols-2 gap-3">
          <MetricCard
            label={t("gegRetrofit.grossTotal")}
            value={`${EUR.format(results.totalGrossMin)}–${EUR.format(results.totalGrossMax)}`}
            description={t("gegRetrofit.grossTotalNote")}
            variant={energyClassVariant(inputs.energyClass)}
          />
          <MetricCard
            label={t("gegRetrofit.subsidy")}
            value={EUR.format(results.totalSubsidy)}
            description={t("gegRetrofit.subsidyNote")}
            variant="success"
          />
          <MetricCard
            label={t("gegRetrofit.netTotal")}
            value={`${EUR.format(results.totalNetMin)}–${EUR.format(results.totalNetMax)}`}
            description={t("gegRetrofit.netTotalNote")}
            variant={energyClassVariant(inputs.energyClass)}
          />
          <MetricCard
            label={t("gegRetrofit.monthly", { years: AMORT_YEARS })}
            value={`${EUR.format(results.monthlyAmortMin)}–${EUR.format(results.monthlyAmortMax)}`}
            description={t("gegRetrofit.monthlyNote")}
            variant="default"
          />
        </div>

        {/* Upgrade list */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">
              {t("gegRetrofit.upgradesTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y">
            {results.upgrades.map((u) => (
              <div
                key={u.id}
                className="flex items-start justify-between gap-2 py-3 text-sm"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {t(`gegRetrofit.upgrades.${u.id}`)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {upgradeMeta(t, u)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-medium">
                    {EUR.format(u.grossMin)}–{EUR.format(u.grossMax)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("gegRetrofit.netRange", {
                      min: EUR.format(u.netMin),
                      max: EUR.format(u.netMax),
                    })}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Chart */}
        {results.chartData.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">
                {t("gegRetrofit.chartTitle")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart
                  data={results.chartData.map((bar) => ({
                    ...bar,
                    name: chartLabel(t(`gegRetrofit.upgrades.${bar.id}`)),
                  }))}
                  margin={{ top: 4, right: 8, bottom: 24, left: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 9 }}
                    angle={-30}
                    textAnchor="end"
                  />
                  <YAxis
                    tickFormatter={(v: number) =>
                      formatCompactNumber(v, { thousandsOnly: true })
                    }
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip
                    formatter={(value, name) => [
                      EUR.format(Number(value)),
                      t(
                        name === "gross"
                          ? "gegRetrofit.gross"
                          : "gegRetrofit.net",
                      ),
                    ]}
                  />
                  <Legend
                    formatter={(value) =>
                      t(
                        value === "gross"
                          ? "gegRetrofit.gross"
                          : "gegRetrofit.net",
                      )
                    }
                  />
                  <Bar
                    dataKey="gross"
                    fill="var(--chart-2)"
                    radius={[4, 4, 0, 0]}
                    name="gross"
                  />
                  <Bar
                    dataKey="net"
                    fill="var(--chart-4)"
                    radius={[4, 4, 0, 0]}
                    name="net"
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
      </>
    )
  }

  return (
    <div className={cn("space-y-6", className)}>
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <Zap className="h-5 w-5 text-muted-foreground" />
            {t("gegRetrofit.title")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("gegRetrofit.intro")}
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
              {t("gegRetrofit.propertyDetails")}
            </CardTitle>
            <CardDescription>
              {t("gegRetrofit.propertyDetailsDescription")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FormRow
              label={t("gegRetrofit.energyClass")}
              tooltip={t("gegRetrofit.energyClassTooltip")}
              required
            >
              <Select
                value={inputs.energyClass}
                onValueChange={(v) =>
                  setInputs((p) => ({ ...p, energyClass: v as EnergyClass }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ENERGY_CLASSES.map((ec) => (
                    <SelectItem key={ec} value={ec}>
                      {energyClassLabel(t, ec)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormRow>

            <FormRow
              label={t("gegRetrofit.size")}
              htmlFor="sizeSqm"
              required
              tooltip={t("gegRetrofit.sizeTooltip")}
            >
              <Input
                id="sizeSqm"
                type="number"
                min="10"
                placeholder={t("gegRetrofit.sizePlaceholder")}
                value={inputs.sizeSqm}
                onChange={(e) =>
                  setInputs((p) => ({ ...p, sizeSqm: e.target.value }))
                }
              />
            </FormRow>

            <FormRow
              label={t("gegRetrofit.buildingType")}
              tooltip={t("gegRetrofit.buildingTypeTooltip")}
            >
              <Select
                value={inputs.buildingType}
                onValueChange={(v) =>
                  setInputs((p) => ({
                    ...p,
                    buildingType: v as BuildingType,
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BUILDING_TYPES.map((k) => (
                    <SelectItem key={k} value={k}>
                      {t(`gegRetrofit.buildingTypes.${k}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormRow>

            <FormRow
              label={t("gegRetrofit.buildingYear")}
              tooltip={t("gegRetrofit.buildingYearTooltip")}
            >
              <Select
                value={inputs.buildingYearBracket}
                onValueChange={(v) =>
                  setInputs((p) => ({
                    ...p,
                    buildingYearBracket: v as BuildingYearBracket,
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {YEAR_BRACKETS.map((k) => (
                    <SelectItem key={k} value={k}>
                      {t(`gegRetrofit.yearBrackets.${k}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormRow>

            <FormRow
              label={t("gegRetrofit.heating")}
              tooltip={t("gegRetrofit.heatingTooltip")}
            >
              <Select
                value={inputs.heatingSystem}
                onValueChange={(v) =>
                  setInputs((p) => ({
                    ...p,
                    heatingSystem: v as HeatingSystem,
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HEATING_SYSTEMS.map((k) => (
                    <SelectItem key={k} value={k}>
                      {t(`gegRetrofit.heatingSystems.${k}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormRow>
          </CardContent>
        </Card>

        {/* Results */}
        <div className="space-y-4">{renderResults()}</div>
      </div>

      {/* Educational section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Info className="h-4 w-4" />
            {t("gegRetrofit.eduTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <div className="grid gap-3 sm:grid-cols-3">
            {EDU_SECTIONS.map((section) => (
              <div key={section}>
                <p className="font-medium text-foreground">
                  {t(`gegRetrofit.${section}Title`)}
                </p>
                <p>
                  <Trans
                    t={t}
                    i18nKey={`gegRetrofit.${section}Body`}
                    components={{ strong: <strong /> }}
                  />
                </p>
              </div>
            ))}
          </div>
          <p className="text-xs">{t("gegRetrofit.eduSources")}</p>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        {t("gegRetrofit.disclaimer")}
      </p>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { GegRetrofitCalculator }
export default GegRetrofitCalculator
