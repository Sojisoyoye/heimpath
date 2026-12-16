/**
 * Sample listing: the Leipzig-Gohlis apartment from the approved mockup. The
 * landing hero's preview shows its result, and the try-before-buy demo
 * (/tools/roi-calculator?sample=1) opens the evaluation with the same
 * inputs, so both read from here and can't drift apart.
 */

import { createInitialState } from "./evaluationState"
import type { PropertyEvaluationState } from "./types"

/******************************************************************************
                              Constants
******************************************************************************/

/**
 * The inputs: 62 m², €195,000, €9.40/m² cold rent, €50 parking, Hausgeld
 * €160 passed on and €75 not, 80% loan at 3.6% with 2% repayment. The state
 * is Saxony (Leipzig), so its 5.5% transfer tax applies and the price is
 * compared with the Saxon average. Everything else uses the calculator's
 * defaults.
 */
export const SAMPLE_LISTING = {
  address: "Leipzig-Gohlis",
  stateCode: "SN",
  squareMeters: 62,
  purchasePrice: 195_000,
  rentPerSqm: 9.4,
  parkingRent: 50,
  hausgeldAllocable: 160,
  hausgeldNonAllocable: 75,
  loanPercent: 80,
  interestRatePercent: 3.6,
  repaymentRatePercent: 2,
} as const

/**
 * The result POST /calculators/property-evaluations/calculate returns for
 * SAMPLE_LISTING, for the static preview. tests/demo.spec.ts checks the
 * preview against the live calculation; after changing the inputs, take the
 * new figures from the endpoint, not by hand.
 */
export const SAMPLE_RESULT = {
  // 20% of the price plus buying costs of €21,586.50 (11.07%)
  cashNeeded: 60_586.5,
  monthlyAfterTax: -101.8,
  monthlyBeforeTax: -170.2,
  grossYield: 0.036,
  // (−170.20 + 728.00) × 12 over price plus buying costs (€216,586.50)
  netYield: 0.031,
  /**
   * Red flags in the full report (the free result shows the top one): you
   * pay in every month, expensive compared with the rent, priced above the
   * regional average, check the repair fund.
   */
  flagCount: 4,
} as const

/******************************************************************************
                              Functions
******************************************************************************/

/** The evaluation inputs for the sample listing. */
export function createSampleState(): PropertyEvaluationState {
  const defaults = createInitialState(SAMPLE_LISTING.stateCode)
  const s = SAMPLE_LISTING
  return {
    ...defaults,
    propertyInfo: {
      ...defaults.propertyInfo,
      address: s.address,
      squareMeters: s.squareMeters,
      purchasePrice: s.purchasePrice,
    },
    rent: {
      ...defaults.rent,
      rentPerSqm: s.rentPerSqm,
      parkingRent: s.parkingRent,
    },
    operatingCosts: {
      ...defaults.operatingCosts,
      hausgeldAllocable: s.hausgeldAllocable,
      hausgeldNonAllocable: s.hausgeldNonAllocable,
    },
    financing: {
      ...defaults.financing,
      loanPercent: s.loanPercent,
      interestRatePercent: s.interestRatePercent,
      repaymentRatePercent: s.repaymentRatePercent,
    },
  }
}
