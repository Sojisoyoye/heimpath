/**
 * Input updaters for the evaluation form: one partial update per section.
 */

import { type Dispatch, type SetStateAction, useMemo } from "react"

import type {
  FinancingInputs,
  OperatingCostsInputs,
  PropertyEvaluationState,
  PropertyInfoInputs,
  RentInputs,
} from "./types"

/** Stable section updaters for a PropertyEvaluationState setter. */
function useInputUpdaters(
  setState: Dispatch<SetStateAction<PropertyEvaluationState>>,
) {
  return useMemo(
    () => ({
      onPropertyInfo: (updates: Partial<PropertyInfoInputs>) =>
        setState((prev) => ({
          ...prev,
          propertyInfo: { ...prev.propertyInfo, ...updates },
        })),
      onRent: (updates: Partial<RentInputs>) =>
        setState((prev) => ({ ...prev, rent: { ...prev.rent, ...updates } })),
      onOperatingCosts: (updates: Partial<OperatingCostsInputs>) =>
        setState((prev) => ({
          ...prev,
          operatingCosts: { ...prev.operatingCosts, ...updates },
        })),
      onFinancing: (updates: Partial<FinancingInputs>) =>
        setState((prev) => ({
          ...prev,
          financing: { ...prev.financing, ...updates },
        })),
    }),
    [setState],
  )
}

export { useInputUpdaters }
