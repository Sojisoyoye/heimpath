/**
 * Mortgage Comparison Step Content
 * Guidance for comparing mortgage offers from multiple lenders
 */

import type { JourneyStep } from "@/models/journey"
import { GUIDE_CTAS, GuideCards } from "./GuideCards"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function MortgageComparison(_props: Readonly<IProps>) {
  return (
    <GuideCards
      guide="mortgageComparison"
      ctas={{ compareMortgageOffers: GUIDE_CTAS.mortgageCalculator }}
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { MortgageComparison }
