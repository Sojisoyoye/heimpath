/**
 * Exit tax helpers of the ownership comparison.
 */

interface IExitFigures {
  exitPropertyValue: number
  capitalGainsTax: number
  distributionTax?: number
  netExitProceeds: number
}

/******************************************************************************
                              Constants
******************************************************************************/

/******************************************************************************
                              Functions
******************************************************************************/

/**
 * Tax on paying the exit proceeds out to the shareholder. Comparisons saved
 * before the API returned it get the remainder of the exit breakdown.
 */
function distributionTaxOf(scenario: IExitFigures): number {
  if (scenario.distributionTax != null) return scenario.distributionTax
  const remainder =
    scenario.exitPropertyValue -
    scenario.capitalGainsTax -
    scenario.netExitProceeds
  return Math.max(0, Math.round(remainder * 100) / 100)
}

/******************************************************************************
                              Export
******************************************************************************/

export type { IExitFigures }
export { distributionTaxOf }
