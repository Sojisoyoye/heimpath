/**
 * Rent Ceiling Section — Section 2 of Rent Analyser
 * Checks whether a rent exceeds the legal Mietpreisbremse cap (§556d BGB).
 * Postcode, size, and building year are shared from Section 1.
 */

import { useState } from "react"
import { useTranslation } from "react-i18next"
import {
  ANALYTICS_CALCULATORS,
  ANALYTICS_EVENTS,
} from "@/common/constants/analyticsEvents"
import { cn } from "@/common/utils"
import { EUR_FORMATTER_0, formatNumber } from "@/common/utils/formatters"
import { AssumptionsNote } from "@/components/Common/AssumptionsNote"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useCheckRentCeiling } from "@/hooks/mutations/useCalculatorMutations"
import useCustomToast from "@/hooks/useCustomToast"
import { track } from "@/lib/analytics"
import type { RentCeilingCity } from "@/models/calculator"
import {
  CalculatorEmptyState,
  CalculatorSubheading,
  ResultRows,
} from "../common/CalculatorLayout"
import { FormRow } from "../common/FormRow"
import { OptionSelect } from "../common/OptionSelect"

// ***************************************************************************
//                              Types
// ***************************************************************************

interface IProps {
  postcode: string
  onPostcodeChange: (v: string) => void
  sizeSqm: string
  onSizeSqmChange: (v: string) => void
  buildingYear: string
  onBuildingYearChange: (v: string) => void
}

// ***************************************************************************
//                              Constants
// ***************************************************************************

const EUR = EUR_FORMATTER_0

/** Cities in display order; names are in calculators.json. */
const CITIES: readonly RentCeilingCity[] = [
  "berlin",
  "hamburg",
  "munich",
  "frankfurt",
]

// ***************************************************************************
//                              Main Component
// ***************************************************************************

function RentCeilingSection(props: Readonly<IProps>) {
  const {
    postcode,
    onPostcodeChange,
    sizeSqm,
    onSizeSqmChange,
    buildingYear,
    onBuildingYearChange,
  } = props

  const [city, setCity] = useState<RentCeilingCity>("berlin")
  const [currentRent, setCurrentRent] = useState("")

  const check = useCheckRentCeiling()
  const { showErrorToast } = useCustomToast()
  const { t } = useTranslation("calculators")

  const allFilled =
    postcode.length === 5 && sizeSqm.length > 0 && currentRent.length > 0

  function handleCheck() {
    check.mutate(
      {
        city,
        postcode,
        sizeSqm: Number(sizeSqm),
        currentRent: Number(currentRent),
        ...(buildingYear ? { buildingYear: Number(buildingYear) } : {}),
      },
      {
        onSuccess: () =>
          track(ANALYTICS_EVENTS.calculatorUsed, {
            calculator: ANALYTICS_CALCULATORS.rentCeiling,
          }),
        onError: () => showErrorToast(t("rentAnalyser.ceiling.failed")),
      },
    )
  }

  const result = check.data

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <FormRow htmlFor="rc-city" label={t("rentAnalyser.ceiling.city")}>
          <OptionSelect
            id="rc-city"
            value={city}
            onChange={setCity}
            options={CITIES}
            getLabel={(c) => t(`rentAnalyser.ceiling.cities.${c}`)}
            placeholder={t("rentAnalyser.ceiling.cityPlaceholder")}
          />
        </FormRow>

        {/* Postcode, size and building year are shared with the market rent */}
        <FormRow
          label={t("rentAnalyser.postcode")}
          htmlFor="rc-postcode"
          required
        >
          <Input
            id="rc-postcode"
            type="text"
            inputMode="numeric"
            maxLength={5}
            placeholder={t("rentAnalyser.ceiling.postcodePlaceholder")}
            value={postcode}
            onChange={(e) =>
              onPostcodeChange(e.target.value.replace(/\D/g, "").slice(0, 5))
            }
          />
        </FormRow>

        <FormRow
          label={t("rentAnalyser.ceiling.flatSize")}
          htmlFor="rc-sizeSqm"
          required
        >
          <Input
            id="rc-sizeSqm"
            type="number"
            min="1"
            max="1000"
            placeholder={t("rentAnalyser.sizePlaceholder")}
            value={sizeSqm}
            onChange={(e) => onSizeSqmChange(e.target.value)}
          />
        </FormRow>

        <FormRow
          label={t("rentAnalyser.buildingYear")}
          htmlFor="rc-buildingYear"
          optional
          tooltip={t("rentAnalyser.ceiling.buildingYearTooltip")}
        >
          <Input
            id="rc-buildingYear"
            type="number"
            min="1800"
            max="2030"
            placeholder={t("rentAnalyser.ceiling.buildingYearPlaceholder")}
            value={buildingYear}
            onChange={(e) => onBuildingYearChange(e.target.value)}
          />
        </FormRow>

        <FormRow
          label={t("rentAnalyser.ceiling.rent")}
          htmlFor="rc-currentRent"
          required
        >
          <Input
            id="rc-currentRent"
            type="number"
            min="1"
            placeholder={t("rentAnalyser.ceiling.rentPlaceholder")}
            value={currentRent}
            onChange={(e) => setCurrentRent(e.target.value)}
          />
        </FormRow>

        <div className="pt-2">
          <Button
            size="lg"
            className="px-5"
            onClick={handleCheck}
            disabled={!allFilled || check.isPending}
          >
            {check.isPending
              ? t("rentAnalyser.ceiling.checking")
              : t("rentAnalyser.ceiling.submit")}
          </Button>
        </div>
      </div>

      <div
        className="space-y-4 border-t pt-6"
        aria-live="polite"
        data-testid="rent-ceiling-result"
      >
        {!result ? (
          <CalculatorEmptyState>
            {t("rentAnalyser.ceiling.empty")}
          </CalculatorEmptyState>
        ) : (
          <>
            <CalculatorSubheading
              className={cn(
                "text-lg",
                result.status === "OVER_LIMIT" && "text-destructive",
              )}
            >
              {t(`rentAnalyser.ceiling.verdict.${result.status}`)}
            </CalculatorSubheading>

            {result.status === "OVER_LIMIT" && (
              <p className="text-sm">
                {t("rentAnalyser.ceiling.overLimitWarning")}
              </p>
            )}

            <ResultRows
              rows={[
                {
                  label: t("rentAnalyser.ceiling.yourRent"),
                  value: EUR.format(result.currentRent),
                },
                {
                  label: t("rentAnalyser.ceiling.legalCeiling"),
                  value: EUR.format(result.ceilingRent),
                  strong: true,
                },
                {
                  label: t("rentAnalyser.ceiling.referenceRent"),
                  value: t("rentAnalyser.ceiling.perSqmValue", {
                    value: formatNumber(result.referenceRentPerSqm, 2),
                  }),
                },
                {
                  label: t("rentAnalyser.ceiling.flatSizeRow"),
                  value: t("rentAnalyser.ceiling.sizeValue", {
                    size: result.sizeSqm,
                  }),
                },
                ...(result.status === "OVER_LIMIT"
                  ? [
                      {
                        label: t("rentAnalyser.ceiling.overpayment"),
                        hint: t("rentAnalyser.ceiling.overpaymentHint"),
                        value: EUR.format(result.overpaymentEur),
                        strong: true,
                        tone: "loss" as const,
                      },
                    ]
                  : []),
                ...(result.status === "ROOM_TO_INCREASE"
                  ? [
                      {
                        label: t("rentAnalyser.ceiling.couldIncrease"),
                        hint: t("rentAnalyser.ceiling.couldIncreaseHint"),
                        value: EUR.format(result.roomToIncreaseEur),
                        strong: true,
                      },
                    ]
                  : []),
              ]}
            />

            <AssumptionsNote>
              <span data-testid="rent-ceiling-reference-note">
                {t("rentAnalyser.ceiling.referenceNote")}
              </span>{" "}
              {t("rentAnalyser.ceiling.source", { source: result.dataSource })}{" "}
              {result.disclaimer}
            </AssumptionsNote>
          </>
        )}
      </div>
    </div>
  )
}

// ***************************************************************************
//                              Export
// ***************************************************************************

export { RentCeilingSection }
