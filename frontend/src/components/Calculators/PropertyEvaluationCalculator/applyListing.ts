/**
 * Map facts extracted from a listing onto the evaluation form state.
 * Only fields the listing actually stated are overwritten.
 */

import { GERMAN_STATES } from "@/common/constants"
import type {
  ListingExtraction,
  PropertyEvaluationState,
} from "@/models/propertyEvaluation"

/** Share of total Hausgeld assumed allocable when the listing gives no split. */
export const DEFAULT_ALLOCABLE_SHARE = 0.6

/** A form field a listing can fill; translated as evaluate:import.fields.* */
export type ListingField =
  | "address"
  | "state"
  | "livingSpace"
  | "price"
  | "brokerFee"
  | "currentRent"
  | "hausgeld"
  | "reserves"

export interface ApplyListingResult {
  state: PropertyEvaluationState
  /** The fields that were filled, in form order */
  filled: ListingField[]
  /** True when the Hausgeld split into allocable/non-allocable was estimated */
  estimatedHausgeldSplit: boolean
}

const isNum = (v: number | null | undefined): v is number =>
  typeof v === "number" && Number.isFinite(v) && v > 0

/** Return a new state with the listing's stated values applied. */
export function applyListingToState(
  current: PropertyEvaluationState,
  x: ListingExtraction,
): ApplyListingResult {
  const propertyInfo = { ...current.propertyInfo }
  const rent = { ...current.rent }
  const operatingCosts = { ...current.operatingCosts }
  const filled: ListingField[] = []
  let estimatedHausgeldSplit = false

  const address =
    x.address || [x.postcode, x.city].filter(Boolean).join(" ") || ""
  if (address) {
    propertyInfo.address = address
    filled.push("address")
  }
  const state = GERMAN_STATES.find((s) => s.code === x.stateCode)
  if (state) {
    propertyInfo.stateCode = state.code
    propertyInfo.transferTaxPercent = state.transferTaxRate
    filled.push("state")
  }
  if (isNum(x.livingSpaceSqm)) {
    propertyInfo.squareMeters = x.livingSpaceSqm
    filled.push("livingSpace")
  }
  if (isNum(x.purchasePriceEur)) {
    propertyInfo.purchasePrice = Math.round(x.purchasePriceEur)
    filled.push("price")
  }
  if (typeof x.brokerFeePercent === "number" && x.brokerFeePercent >= 0) {
    propertyInfo.brokerFeePercent = x.brokerFeePercent
    filled.push("brokerFee")
  }

  const sqm = propertyInfo.squareMeters
  if (isNum(x.coldRentMonthlyEur) && sqm > 0) {
    rent.rentPerSqm = Math.round((x.coldRentMonthlyEur / sqm) * 100) / 100
    filled.push("currentRent")
  }

  const hasAllocable = typeof x.hausgeldAllocableEur === "number"
  const hasNonAllocable = typeof x.hausgeldNonAllocableEur === "number"
  if (hasAllocable || hasNonAllocable) {
    const total = x.hausgeldMonthlyEur ?? 0
    operatingCosts.hausgeldAllocable = hasAllocable
      ? (x.hausgeldAllocableEur as number)
      : Math.max(0, total - (x.hausgeldNonAllocableEur as number))
    operatingCosts.hausgeldNonAllocable = hasNonAllocable
      ? (x.hausgeldNonAllocableEur as number)
      : Math.max(0, total - (x.hausgeldAllocableEur as number))
    filled.push("hausgeld")
  } else if (isNum(x.hausgeldMonthlyEur)) {
    const allocable =
      Math.round(x.hausgeldMonthlyEur * DEFAULT_ALLOCABLE_SHARE * 100) / 100
    operatingCosts.hausgeldAllocable = allocable
    operatingCosts.hausgeldNonAllocable =
      Math.round((x.hausgeldMonthlyEur - allocable) * 100) / 100
    estimatedHausgeldSplit = true
    filled.push("hausgeld")
  }
  if (isNum(x.reservesMonthlyEur)) {
    operatingCosts.reservesPortion = x.reservesMonthlyEur
    filled.push("reserves")
  }

  return {
    state: { ...current, propertyInfo, rent, operatingCosts },
    filled,
    estimatedHausgeldSplit,
  }
}
