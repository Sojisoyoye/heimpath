/**
 * The answers both sections of the eligibility checker share (audit P1-13):
 * residency, employment and property use are asked once, and the lender
 * access overview reads its broader groups from them.
 */

import type {
  EmploymentStatus,
  FinancingResidencyStatus,
} from "@/models/calculator"
import { ELIGIBILITY_PROFILES } from "../MortgageEligibilityGuide/eligibilityData"
import type {
  EmploymentType,
  NationalityGroup,
  PropertyUse,
} from "../MortgageEligibilityGuide/types"

/******************************************************************************
                              Types
******************************************************************************/

interface ISharedProfile {
  residency: FinancingResidencyStatus | ""
  employment: EmploymentStatus | ""
  propertyUse: PropertyUse | ""
}

/** Best terms any lender offers for a profile, in percent. */
interface ILenderTerms {
  maxLtv: number
  minDownPayment: number
}

/******************************************************************************
                              Constants
******************************************************************************/

const EMPTY_PROFILE: ISharedProfile = {
  residency: "",
  employment: "",
  propertyUse: "",
}

const NATIONALITY_GROUP: Record<FinancingResidencyStatus, NationalityGroup> = {
  german_citizen: "eu_eea",
  eu_citizen: "eu_eea",
  permanent_resident: "non_eu_permanent",
  temporary_resident: "non_eu_limited",
  non_eu: "non_eu_limited",
  non_resident: "non_resident",
}

/** Lenders lend 5 points less, and want 5 points more down, on rentals. */
const RENTAL_ADJUSTMENT = 5

/******************************************************************************
                              Functions
******************************************************************************/

/** The lender-access group for a residency status. */
function toNationalityGroup(
  residency: FinancingResidencyStatus,
): NationalityGroup {
  return NATIONALITY_GROUP[residency]
}

/** The lender-access employment group; buyers from abroad earn abroad. */
function toEmploymentType(
  residency: FinancingResidencyStatus,
  employment: EmploymentStatus,
): EmploymentType {
  if (residency === "non_resident") return "non_german_income"
  if (employment === "self_employed" || employment === "freelance") {
    return employment
  }
  return "employed"
}

/**
 * Highest loan-to-value and lowest down payment any lender in the overview
 * offers for this profile; null when no lender gives figures.
 */
function bestLenderTerms(
  residency: FinancingResidencyStatus,
  propertyUse: PropertyUse,
): ILenderTerms | null {
  const lenders = ELIGIBILITY_PROFILES[toNationalityGroup(residency)].lenders
  const offers = lenders.filter(
    (l) =>
      l.eligibility !== "not_available" &&
      l.maxLtv != null &&
      l.minDownPayment != null,
  )
  if (offers.length === 0) return null
  const adjust = propertyUse === "rental" ? RENTAL_ADJUSTMENT : 0
  return {
    maxLtv: Math.max(...offers.map((l) => l.maxLtv as number)) - adjust,
    minDownPayment:
      Math.min(...offers.map((l) => l.minDownPayment as number)) + adjust,
  }
}

/******************************************************************************
                              Export
******************************************************************************/

export type { ILenderTerms, ISharedProfile }
export {
  bestLenderTerms,
  EMPTY_PROFILE,
  RENTAL_ADJUSTMENT,
  toEmploymentType,
  toNationalityGroup,
}
