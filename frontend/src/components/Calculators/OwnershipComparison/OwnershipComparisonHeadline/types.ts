/**
 * Inputs of the ownership comparison headline (the full calculation result).
 */

export interface IHeadlineScenario {
  effectiveTaxRate: number
  totalNetRentalIncome: number
  capitalGainsTax: number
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
