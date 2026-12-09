/**
 * Read-only input fields of a shared hidden cost calculation.
 */

import { GERMAN_STATES, PROPERTY_TYPES } from "@/common/constants"
import { formatEur } from "@/common/utils"
import type { HiddenCostCalculationPublic } from "@/models/calculator"
import type { ISharedField } from "../SharedFieldGrid"

/******************************************************************************
                              Constants
******************************************************************************/

const RENOVATION_LABELS: Record<string, string> = {
  none: "None",
  light: "Light (~3%)",
  medium: "Medium (~8%)",
  full: "Full (~15%)",
}

/******************************************************************************
                              Functions
******************************************************************************/

/** Input fields of a shared calculation, with readable labels. */
export function buildHiddenCostsFields(
  calc: HiddenCostCalculationPublic,
): ISharedField[] {
  const state = GERMAN_STATES.find((s) => s.code === calc.stateCode)
  const propertyType = PROPERTY_TYPES.find((t) => t.value === calc.propertyType)

  return [
    { label: "Purchase Price", value: formatEur(calc.propertyPrice) },
    { label: "State", value: state?.name ?? calc.stateCode },
    { label: "Property Type", value: propertyType?.label ?? calc.propertyType },
    { label: "Agent Commission", value: calc.includeAgent ? "Yes" : "No" },
    {
      label: "Renovation",
      value: RENOVATION_LABELS[calc.renovationLevel] ?? calc.renovationLevel,
    },
    { label: "Moving Costs", value: calc.includeMoving ? "Yes" : "No" },
  ]
}

/** Transfer tax rate the saved result was calculated with, in percent. */
export function sharedTransferTaxRate(
  calc: HiddenCostCalculationPublic,
): number | undefined {
  if (calc.propertyPrice <= 0) return undefined
  return Number(((calc.transferTax / calc.propertyPrice) * 100).toFixed(2))
}
