/**
 * Evaluation state: defaults and the copy kept in localStorage.
 */

import { DEFAULT_STATE_CODE, GERMAN_STATES } from "@/common/constants"
import { EVALUATION_DEFAULTS } from "@/common/constants/propertyEvaluation"
import type { PropertyEvaluationState } from "./types"

/******************************************************************************
                              Constants
******************************************************************************/

const STORAGE_KEY_PREFIX = "property-evaluation-"

/******************************************************************************
                              Functions
******************************************************************************/

/** Get transfer tax rate for a German state. */
function getTransferTaxRate(stateCode?: string): number {
  if (!stateCode) return 5.0
  const state = GERMAN_STATES.find((s) => s.code === stateCode)
  return state?.transferTaxRate || 5.0
}

/**
 * Create initial state with defaults. A new form starts in the default state
 * (Berlin) unless a prefill names one.
 */
export function createInitialState(
  initialStateCode?: string,
  initialBudget?: number,
  initialSquareMeters?: number,
  initialMonthlyRent?: number,
): PropertyEvaluationState {
  return buildState(
    initialStateCode ?? DEFAULT_STATE_CODE,
    initialBudget,
    initialSquareMeters,
    initialMonthlyRent,
  )
}

/**
 * Defaults for every field, with the given state (or none). Merges with
 * stored drafts and saved evaluations use this, so a record that never had a
 * state doesn't get one next to its own transfer tax.
 */
function buildState(
  initialStateCode?: string,
  initialBudget?: number,
  initialSquareMeters?: number,
  initialMonthlyRent?: number,
): PropertyEvaluationState {
  const transferTax = getTransferTaxRate(initialStateCode)
  const squareMeters =
    initialSquareMeters && initialSquareMeters > 0 ? initialSquareMeters : 0
  const rentPerSqm =
    initialMonthlyRent && initialMonthlyRent > 0 && squareMeters > 0
      ? initialMonthlyRent / squareMeters
      : EVALUATION_DEFAULTS.RENT_PER_SQM

  return {
    propertyInfo: {
      address: "",
      stateCode: initialStateCode,
      squareMeters,
      purchasePrice: initialBudget && initialBudget > 0 ? initialBudget : 0,
      brokerFeePercent: EVALUATION_DEFAULTS.BROKER_FEE_PERCENT,
      notaryFeePercent: EVALUATION_DEFAULTS.NOTARY_FEE_PERCENT,
      landRegistryFeePercent: EVALUATION_DEFAULTS.LAND_REGISTRY_FEE_PERCENT,
      transferTaxPercent: transferTax,
    },
    rent: {
      rentPerSqm,
      parkingRent: EVALUATION_DEFAULTS.PARKING_RENT,
      depreciationRatePercent: EVALUATION_DEFAULTS.DEPRECIATION_RATE_PERCENT,
      buildingSharePercent: EVALUATION_DEFAULTS.BUILDING_SHARE_PERCENT,
      costIncreasePercent: EVALUATION_DEFAULTS.COST_INCREASE_PERCENT,
      rentIncreasePercent: EVALUATION_DEFAULTS.RENT_INCREASE_PERCENT,
      valueIncreasePercent: EVALUATION_DEFAULTS.VALUE_INCREASE_PERCENT,
      equityInterestPercent: EVALUATION_DEFAULTS.EQUITY_INTEREST_PERCENT,
      marginalTaxRatePercent: EVALUATION_DEFAULTS.MARGINAL_TAX_RATE_PERCENT,
      personalTaxableIncome: EVALUATION_DEFAULTS.PERSONAL_TAXABLE_INCOME,
      renovationYear: EVALUATION_DEFAULTS.RENOVATION_YEAR,
      renovationCost: EVALUATION_DEFAULTS.RENOVATION_COST,
      startYear: EVALUATION_DEFAULTS.START_YEAR,
      analysisYears: EVALUATION_DEFAULTS.ANALYSIS_YEARS,
    },
    operatingCosts: {
      hausgeldAllocable: EVALUATION_DEFAULTS.HAUSGELD_ALLOCABLE,
      propertyTaxMonthly: EVALUATION_DEFAULTS.PROPERTY_TAX_MONTHLY,
      hausgeldNonAllocable: EVALUATION_DEFAULTS.HAUSGELD_NON_ALLOCABLE,
      reservesPortion: EVALUATION_DEFAULTS.RESERVES_PORTION,
    },
    financing: {
      loanPercent: EVALUATION_DEFAULTS.LOAN_PERCENT,
      interestRatePercent: EVALUATION_DEFAULTS.INTEREST_RATE_PERCENT,
      repaymentRatePercent: EVALUATION_DEFAULTS.REPAYMENT_RATE_PERCENT,
      includeAcquisitionCosts: EVALUATION_DEFAULTS.INCLUDE_ACQUISITION_COSTS,
    },
  }
}

/** Load state from localStorage. */
export function loadFromStorage(
  journeyId?: string,
  initialStateCode?: string,
  initialBudget?: number,
  initialSquareMeters?: number,
  initialMonthlyRent?: number,
): PropertyEvaluationState {
  const storageKey = STORAGE_KEY_PREFIX + (journeyId || "standalone")

  const defaults = createInitialState(
    initialStateCode,
    initialBudget,
    initialSquareMeters,
    initialMonthlyRent,
  )

  // Fresh prefill values (e.g. from the landing page) should win over
  // whatever was previously saved for this browser — otherwise a returning
  // user's stale stored numbers silently override what they just entered.
  const hasFreshPrefill = Boolean(
    (initialBudget && initialBudget > 0) ||
      (initialSquareMeters && initialSquareMeters > 0) ||
      (initialMonthlyRent && initialMonthlyRent > 0),
  )
  if (hasFreshPrefill) return defaults

  try {
    const stored = localStorage.getItem(storageKey)
    if (stored) {
      const parsed = JSON.parse(stored)
      // Validate new structure by checking for a key unique to the new format
      if (
        parsed?.operatingCosts &&
        "hausgeldAllocable" in parsed.operatingCosts &&
        parsed?.rent &&
        !("allocableCostsPerSqm" in parsed.rent)
      ) {
        // Merge defaults for any missing new fields (backward compat). A
        // draft without a state keeps it empty: its transfer tax is its own.
        const base = buildState(
          initialStateCode,
          initialBudget,
          initialSquareMeters,
          initialMonthlyRent,
        )
        return {
          ...base,
          ...parsed,
          rent: { ...base.rent, ...parsed.rent },
          propertyInfo: { ...base.propertyInfo, ...parsed.propertyInfo },
          operatingCosts: {
            ...base.operatingCosts,
            ...parsed.operatingCosts,
          },
          financing: { ...base.financing, ...parsed.financing },
        } as PropertyEvaluationState
      }
      // Old format detected: discard and use fresh defaults
      localStorage.removeItem(storageKey)
    }
  } catch {
    // Ignore parse errors
  }

  return defaults
}

/** Save state to localStorage. */
export function saveToStorage(
  journeyId: string,
  state: PropertyEvaluationState,
): void {
  try {
    localStorage.setItem(STORAGE_KEY_PREFIX + journeyId, JSON.stringify(state))
  } catch {
    // Ignore storage errors
  }
}

/** Forget the saved draft, so the next visit starts with an empty form. */
export function clearStorage(journeyId: string): void {
  try {
    localStorage.removeItem(STORAGE_KEY_PREFIX + journeyId)
  } catch {
    // Ignore storage errors
  }
}

/** Fill fields a saved (possibly older) evaluation doesn't have with defaults. */
export function withDefaults(
  inputs: PropertyEvaluationState,
): PropertyEvaluationState {
  const defaults = buildState(inputs.propertyInfo?.stateCode)
  return {
    propertyInfo: { ...defaults.propertyInfo, ...inputs.propertyInfo },
    rent: { ...defaults.rent, ...inputs.rent },
    operatingCosts: { ...defaults.operatingCosts, ...inputs.operatingCosts },
    financing: { ...defaults.financing, ...inputs.financing },
  }
}
