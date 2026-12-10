/**
 * Inputs of the ownership comparison headline (the full calculation result).
 */

export interface IHeadlineScenario {
  effectiveTaxRate: number
  totalNetRentalIncome: number
  exitPropertyValue: number
  capitalGainsTax: number
  /** Absent in comparisons saved before the API returned it. */
  distributionTax?: number
  netExitProceeds: number
  totalWealth: number
}

export interface IHeadlineResult {
  private: IHeadlineScenario
  gmbh: IHeadlineScenario
  breakevenYear: number | null
  gmbhAdvantageAtExit: number
  recommendation: string
}
