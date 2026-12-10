/**
 * Rent, Taxes, Forecast Section
 * Inputs for rental income, depreciation, tax settings, and forecast assumptions
 */

import { Link, useRouterState } from "@tanstack/react-router"
import { ChevronDown, Info } from "lucide-react"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { GERMAN_STATES } from "@/common/constants"
import { MARKET_DATA_BY_STATE } from "@/common/constants/propertyGoals"
import { cn } from "@/common/utils"
import {
  EUR_FORMATTER_2 as CURRENCY_FORMATTER,
  formatRate,
} from "@/common/utils/formatters"
import { Input } from "@/components/ui/input"
import { isLoggedIn } from "@/hooks/useAuth"
import { FormRow } from "../../common/FormRow"
import type { RentInputs } from "../types"
import { InputSection, SummaryRows } from "./InputSection"

interface IProps {
  values: RentInputs
  squareMeters: number
  totalAllocableCosts: number
  stateCode?: string
  onChange: (updates: Partial<RentInputs>) => void
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/**
 * Link to the rent analyser. It needs an account, so logged-out visitors are
 * told so and sent to sign up first, then on to the analyser; the inputs stay
 * in the saved draft. Login is read after mount so the prerendered HTML and
 * the first client render match.
 */
function MarketRentLink(props: Readonly<{ currentHref: string }>) {
  const { currentHref } = props
  const { t } = useTranslation("evaluate")
  const [loggedIn, setLoggedIn] = useState(false)
  useEffect(() => setLoggedIn(isLoggedIn()), [])
  const className =
    "text-foreground underline underline-offset-4 hover:text-muted-foreground"

  if (loggedIn) {
    return (
      <Link
        to="/calculators"
        // The analyser links back here; the draft is kept in storage.
        search={{ tab: "rent-analyser", from: currentHref }}
        className={className}
      >
        {t("form.rent.marketRent")}
      </Link>
    )
  }
  const analyserPath = `/calculators?tab=rent-analyser&from=${encodeURIComponent(currentHref)}`
  return (
    <Link
      to="/signup"
      search={{ redirect: analyserPath }}
      className={className}
    >
      {t("form.rent.marketRentSignup")}
    </Link>
  )
}

/** Default component. Rent, Taxes, Forecast section. */
function RentSection(props: IProps) {
  const currentHref = useRouterState({ select: (st) => st.location.href })
  const { t } = useTranslation("evaluate")
  const [showAssumptions, setShowAssumptions] = useState(false)
  const {
    values,
    squareMeters,
    totalAllocableCosts,
    stateCode,
    onChange,
    className,
  } = props

  const marketData = stateCode ? MARKET_DATA_BY_STATE[stateCode] : undefined
  const stateName = stateCode
    ? GERMAN_STATES.find((s) => s.code === stateCode)?.name
    : undefined

  const handleNumberChange = (field: keyof RentInputs, value: string) => {
    const num = parseFloat(value) || 0
    onChange({ [field]: num })
  }

  const coldRentMonthly = values.rentPerSqm * squareMeters + values.parkingRent
  const warmRentMonthly = coldRentMonthly + totalAllocableCosts

  return (
    <InputSection
      title={t("form.rent.title")}
      description={t("form.rent.description")}
      className={className}
    >
      <FormRow
        htmlFor="rentPerSqm"
        label={t("form.rent.rentPerSqm")}
        tooltip={t("form.rent.rentPerSqmTooltip")}
      >
        <Input
          id="rentPerSqm"
          type="number"
          step="0.5"
          min="0"
          placeholder={t("form.rent.rentPerSqmPlaceholder")}
          value={values.rentPerSqm || ""}
          onChange={(e) => handleNumberChange("rentPerSqm", e.target.value)}
        />
      </FormRow>
      <FormRow htmlFor="parkingRent" label={t("form.rent.parkingRent")}>
        <Input
          id="parkingRent"
          type="number"
          step="10"
          min="0"
          placeholder={t("form.rent.parkingRentPlaceholder")}
          value={values.parkingRent || ""}
          onChange={(e) => handleNumberChange("parkingRent", e.target.value)}
        />
      </FormRow>
      {marketData && stateName && (
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <Info className="h-3 w-3 shrink-0" />
          {t("form.rent.average", {
            state: stateName,
            average: CURRENCY_FORMATTER.format(marketData.avgRentPerSqm),
            min: CURRENCY_FORMATTER.format(marketData.rentRange.min),
            max: CURRENCY_FORMATTER.format(marketData.rentRange.max),
          })}
        </p>
      )}
      <p className="text-xs">
        <MarketRentLink currentHref={currentHref} />
      </p>

      {/* Rent summary */}
      {squareMeters > 0 && (
        <SummaryRows
          rows={[
            {
              label: t("form.rent.coldRentFlat"),
              value: CURRENCY_FORMATTER.format(
                values.rentPerSqm * squareMeters,
              ),
            },
            {
              label: t("form.rent.parking"),
              value: CURRENCY_FORMATTER.format(values.parkingRent),
            },
            {
              label: t("form.rent.totalColdRent"),
              value: CURRENCY_FORMATTER.format(coldRentMonthly),
            },
            {
              label: t("form.rent.tenantCosts"),
              value: CURRENCY_FORMATTER.format(totalAllocableCosts),
            },
            {
              label: t("form.rent.warmRent"),
              value: CURRENCY_FORMATTER.format(warmRentMonthly),
              strong: true,
            },
          ]}
        />
      )}

      <button
        type="button"
        className="flex w-full items-center justify-between border-t pt-4 text-left text-sm font-medium text-muted-foreground hover:text-foreground"
        onClick={() => setShowAssumptions((v) => !v)}
        aria-expanded={showAssumptions}
        aria-controls="rent-assumptions"
      >
        <span>
          {t("form.rent.assumptionsToggle")}
          <span className="block text-xs font-normal">
            {t("form.rent.assumptionsSummary", {
              taxRate: formatRate(values.marginalTaxRatePercent),
              rentRise: formatRate(values.rentIncreasePercent),
              years: values.analysisYears,
            })}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 transition-transform",
            showAssumptions && "rotate-180",
          )}
        />
      </button>
      <div
        id="rent-assumptions"
        hidden={!showAssumptions}
        className="space-y-3"
      >
        {/* Taxes subsection */}
        <div className="space-y-3 border-t pt-4">
          <p className="text-sm font-medium text-muted-foreground">
            {t("form.rent.taxes")}
          </p>
          <FormRow
            htmlFor="depreciationRate"
            label={t("form.rent.depreciationRate")}
            tooltip={t("form.rent.depreciationRateTooltip")}
          >
            <Input
              id="depreciationRate"
              type="number"
              step="0.1"
              min="0"
              max="5"
              value={values.depreciationRatePercent || ""}
              onChange={(e) =>
                handleNumberChange("depreciationRatePercent", e.target.value)
              }
            />
          </FormRow>
          <FormRow
            htmlFor="buildingShare"
            label={t("form.rent.buildingShare")}
            tooltip={t("form.rent.buildingShareTooltip")}
          >
            <Input
              id="buildingShare"
              type="number"
              step="5"
              min="0"
              max="100"
              value={values.buildingSharePercent || ""}
              onChange={(e) =>
                handleNumberChange("buildingSharePercent", e.target.value)
              }
            />
          </FormRow>
          <FormRow
            htmlFor="marginalTaxRate"
            label={t("form.rent.marginalTaxRate")}
            tooltip={t("form.rent.marginalTaxRateTooltip")}
          >
            <Input
              id="marginalTaxRate"
              type="number"
              step="1"
              min="0"
              max="50"
              placeholder={t("form.rent.marginalTaxRatePlaceholder")}
              value={values.marginalTaxRatePercent || ""}
              onChange={(e) =>
                handleNumberChange("marginalTaxRatePercent", e.target.value)
              }
            />
          </FormRow>
        </div>

        {/* Tax Context subsection */}
        <div className="space-y-3 border-t pt-4">
          <p className="text-sm font-medium text-muted-foreground">
            {t("form.rent.taxContext")}
          </p>
          <FormRow
            htmlFor="personalTaxableIncome"
            label={t("form.rent.taxableIncome")}
            tooltip={t("form.rent.taxableIncomeTooltip")}
          >
            <Input
              id="personalTaxableIncome"
              type="number"
              step="1000"
              min="0"
              placeholder={t("form.rent.taxableIncomePlaceholder")}
              value={values.personalTaxableIncome || ""}
              onChange={(e) =>
                handleNumberChange("personalTaxableIncome", e.target.value)
              }
            />
          </FormRow>
        </div>

        {/* Renovation subsection */}
        <div className="space-y-3 border-t pt-4">
          <p className="text-sm font-medium text-muted-foreground">
            {t("form.rent.renovation")}
          </p>
          <FormRow
            htmlFor="renovationYear"
            label={t("form.rent.renovationYear")}
            tooltip={t("form.rent.renovationYearTooltip")}
          >
            <Input
              id="renovationYear"
              type="number"
              step="1"
              min="0"
              max="20"
              placeholder={t("form.rent.renovationYearPlaceholder")}
              value={values.renovationYear || ""}
              onChange={(e) =>
                handleNumberChange("renovationYear", e.target.value)
              }
            />
          </FormRow>
          <FormRow
            htmlFor="renovationCost"
            label={t("form.rent.renovationCost")}
            tooltip={t("form.rent.renovationCostTooltip")}
          >
            <Input
              id="renovationCost"
              type="number"
              step="1000"
              min="0"
              placeholder={t("form.rent.renovationCostPlaceholder")}
              value={values.renovationCost || ""}
              onChange={(e) =>
                handleNumberChange("renovationCost", e.target.value)
              }
            />
          </FormRow>
        </div>

        {/* Analysis Period subsection */}
        <div className="space-y-3 border-t pt-4">
          <p className="text-sm font-medium text-muted-foreground">
            {t("form.rent.analysisPeriod")}
          </p>
          <FormRow
            htmlFor="startYear"
            label={t("form.rent.startYear")}
            tooltip={t("form.rent.startYearTooltip")}
          >
            <Input
              id="startYear"
              type="number"
              step="1"
              min="2020"
              max="2040"
              value={values.startYear || ""}
              onChange={(e) => handleNumberChange("startYear", e.target.value)}
            />
          </FormRow>
          <FormRow
            htmlFor="analysisYears"
            label={t("form.rent.analysisYears")}
            tooltip={t("form.rent.analysisYearsTooltip")}
          >
            <Input
              id="analysisYears"
              type="number"
              step="1"
              min="2"
              max="30"
              value={values.analysisYears || ""}
              onChange={(e) =>
                handleNumberChange("analysisYears", e.target.value)
              }
            />
          </FormRow>
        </div>

        {/* Forecast subsection */}
        <div className="space-y-3 border-t pt-4">
          <p className="text-sm font-medium text-muted-foreground">
            {t("form.rent.forecast")}
          </p>
          <FormRow
            htmlFor="costIncrease"
            label={t("form.rent.costIncrease")}
            tooltip={t("form.rent.costIncreaseTooltip")}
          >
            <Input
              id="costIncrease"
              type="number"
              step="0.1"
              min="0"
              max="10"
              value={values.costIncreasePercent || ""}
              onChange={(e) =>
                handleNumberChange("costIncreasePercent", e.target.value)
              }
            />
          </FormRow>
          <FormRow
            htmlFor="rentIncrease"
            label={t("form.rent.rentIncrease")}
            tooltip={t("form.rent.rentIncreaseTooltip")}
          >
            <Input
              id="rentIncrease"
              type="number"
              step="0.1"
              min="0"
              max="10"
              value={values.rentIncreasePercent || ""}
              onChange={(e) =>
                handleNumberChange("rentIncreasePercent", e.target.value)
              }
            />
          </FormRow>
          <FormRow
            htmlFor="valueIncrease"
            label={t("form.rent.valueIncrease")}
            tooltip={t("form.rent.valueIncreaseTooltip")}
          >
            <Input
              id="valueIncrease"
              type="number"
              step="0.1"
              min="0"
              max="10"
              value={values.valueIncreasePercent || ""}
              onChange={(e) =>
                handleNumberChange("valueIncreasePercent", e.target.value)
              }
            />
          </FormRow>
          <FormRow
            htmlFor="equityInterest"
            label={t("form.rent.equityInterest")}
            tooltip={t("form.rent.equityInterestTooltip")}
          >
            <Input
              id="equityInterest"
              type="number"
              step="0.5"
              min="0"
              max="20"
              value={values.equityInterestPercent || ""}
              onChange={(e) =>
                handleNumberChange("equityInterestPercent", e.target.value)
              }
            />
          </FormRow>
        </div>
      </div>
    </InputSection>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { RentSection }
