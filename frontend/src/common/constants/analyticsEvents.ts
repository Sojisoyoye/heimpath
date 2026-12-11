/**
 * Product analytics event catalog (task #313).
 *
 * Every custom event the app sends goes through `track()` in
 * `@/lib/analytics`, and its name and props must be declared here. Props are
 * typed per event so call sites cannot attach free-form data: never add
 * emails, names, addresses, user/record IDs, share IDs, tokens or URLs.
 */

/******************************************************************************
                              Constants
******************************************************************************/

export const ANALYTICS_EVENTS = {
  calculatorUsed: "calculator_used",
  signupCompleted: "signup_completed",
  // Fired when a checkout return is applied (settings, Plan tab).
  passPurchased: "pass_purchased",
  evaluationStarted: "evaluation_started",
  evaluationSaved: "evaluation_saved",
  // The try-before-buy demo (sample apartment) shows its result, once per visit.
  demoResultViewed: "demo_result_viewed",
  pricingViewed: "pricing_viewed",
  leadMagnetDownloaded: "lead_magnet_downloaded",
  affiliateClicked: "affiliate_clicked",
} as const

/** Values for the `calculator` prop of `calculator_used`. */
export const ANALYTICS_CALCULATORS = {
  hiddenCosts: "hidden_costs",
  propertyEvaluation: "property_evaluation",
  mortgageEligibility: "mortgage_eligibility",
  mortgageAmortisation: "mortgage_amortisation",
  rentAnalyser: "rent_analyser",
  rentCeiling: "rent_ceiling",
  rentVsBuy: "rent_vs_buy",
} as const

/** Values for the `partner` prop of `affiliate_clicked` (partners.json ids). */
export const ANALYTICS_AFFILIATE_PARTNERS = {
  hypofriend: "hypofriend",
  interhyp: "interhyp",
  drklein: "drklein",
  loanlink: "loanlink",
} as const

/** Values for the `placement` prop of `affiliate_clicked`. */
export const ANALYTICS_AFFILIATE_PLACEMENTS = {
  calculatorResult: "calculator_result",
  evaluationResult: "evaluation_result",
  guide: "guide",
} as const

/******************************************************************************
                              Types
******************************************************************************/

export type AnalyticsEventName =
  (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS]

export type AnalyticsCalculator =
  (typeof ANALYTICS_CALCULATORS)[keyof typeof ANALYTICS_CALCULATORS]

export type AnalyticsAffiliatePartner =
  (typeof ANALYTICS_AFFILIATE_PARTNERS)[keyof typeof ANALYTICS_AFFILIATE_PARTNERS]

export type AnalyticsAffiliatePlacement =
  (typeof ANALYTICS_AFFILIATE_PLACEMENTS)[keyof typeof ANALYTICS_AFFILIATE_PLACEMENTS]

/** Props allowed per event; `undefined` means the event takes no props. */
export interface IAnalyticsEventProps {
  calculator_used: { calculator: AnalyticsCalculator }
  signup_completed: undefined
  pass_purchased: undefined
  evaluation_started: undefined
  evaluation_saved: undefined
  demo_result_viewed: undefined
  pricing_viewed: undefined
  lead_magnet_downloaded: undefined
  affiliate_clicked: {
    partner: AnalyticsAffiliatePartner
    placement: AnalyticsAffiliatePlacement
  }
}
