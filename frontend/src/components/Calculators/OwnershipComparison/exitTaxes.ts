/**
 * Exit tax helpers of the ownership comparison.
 */

import type { ExitStructure } from "@/models/ownershipComparison"

interface IExitFigures {
  exitPropertyValue: number
  capitalGainsTax: number
  distributionTax?: number
  netExitProceeds: number
}

/******************************************************************************
                              Constants
******************************************************************************/

/** Select labels of the ways the GmbH can sell at exit. */
const EXIT_STRUCTURE_LABELS: Record<ExitStructure, string> = {
  asset_deal: "Asset deal: the GmbH sells the property",
  share_deal: "Share deal: a holding GmbH sells the property GmbH",
}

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
export { distributionTaxOf, EXIT_STRUCTURE_LABELS }
