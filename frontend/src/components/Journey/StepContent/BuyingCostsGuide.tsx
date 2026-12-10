/**
 * Buying Costs Guide Step Content
 * Overview of German property purchase costs and budgeting guidance
 */

import type { JourneyStep } from "@/models/journey"
import { GUIDE_CTAS, GuideCards } from "./GuideCards"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function BuyingCostsGuide(_props: Readonly<IProps>) {
  return (
    <GuideCards
      guide="buyingCostsGuide"
      ctas={{ planFullBudget: GUIDE_CTAS.costCalculator }}
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { BuyingCostsGuide }
