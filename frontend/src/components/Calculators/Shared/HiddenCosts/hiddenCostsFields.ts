/**
 * Read-only input fields of a shared hidden cost calculation.
 */

import type { TFunction } from "i18next"

import { GERMAN_STATES, PROPERTY_TYPES } from "@/common/constants"
import { formatEur } from "@/common/utils"
import type { HiddenCostCalculationPublic } from "@/models/calculator"
import type { ISharedField } from "../SharedFieldGrid"

/******************************************************************************
                              Constants
******************************************************************************/

/** Renovation levels with a label (hiddenCosts.shared.renovationLevels). */
const RENOVATION_LEVELS = ["none", "light", "medium", "full"] as const

type RenovationLevel = (typeof RENOVATION_LEVELS)[number]

function isRenovationLevel(value: string): value is RenovationLevel {
  return (RENOVATION_LEVELS as readonly string[]).includes(value)
}

/******************************************************************************
                              Functions
******************************************************************************/

/** Input fields of a shared calculation, with readable labels. */
export function buildHiddenCostsFields(
  t: TFunction<"calculators">,
  calc: HiddenCostCalculationPublic,
): ISharedField[] {
  const state = GERMAN_STATES.find((s) => s.code === calc.stateCode)
  const propertyType = PROPERTY_TYPES.find((t) => t.value === calc.propertyType)

  const yesNo = (value: boolean) =>
    value ? t("common.shared.yes") : t("common.shared.no")

  return [
    {
      label: t("hiddenCosts.shared.purchasePrice"),
      value: formatEur(calc.propertyPrice),
    },
    {
      label: t("hiddenCosts.shared.state"),
      value: state?.name ?? calc.stateCode,
    },
    {
      label: t("hiddenCosts.shared.propertyType"),
      value: propertyType
        ? t(`common.propertyTypes.${propertyType.value}`)
        : calc.propertyType,
    },
    { label: t("hiddenCosts.shared.agent"), value: yesNo(calc.includeAgent) },
    {
      label: t("hiddenCosts.shared.renovation"),
      value: isRenovationLevel(calc.renovationLevel)
        ? t(`hiddenCosts.shared.renovationLevels.${calc.renovationLevel}`)
        : calc.renovationLevel,
    },
    { label: t("hiddenCosts.shared.moving"), value: yesNo(calc.includeMoving) },
  ]
}

/** Transfer tax rate the saved result was calculated with, in percent. */
export function sharedTransferTaxRate(
  calc: HiddenCostCalculationPublic,
): number | undefined {
  if (calc.propertyPrice <= 0) return undefined
  return Number(((calc.transferTax / calc.propertyPrice) * 100).toFixed(2))
}
