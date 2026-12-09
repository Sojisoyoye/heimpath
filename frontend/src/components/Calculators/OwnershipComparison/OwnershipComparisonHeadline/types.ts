/**
 * Inputs of the ownership comparison headline. Fits both the full
 * calculation result and the public view of a shared comparison.
 */

export interface IHeadlineScenario {
  /** Left out of shared views (it reveals the personal tax rate). */
  effectiveTaxRate?: number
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
