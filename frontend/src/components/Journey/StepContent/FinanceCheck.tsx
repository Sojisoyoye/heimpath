/**
 * Finance Check Step Content
 * Guidance for assessing financial situation before property purchase
 */

import type { JourneyStep } from "@/models/journey"
import { GUIDE_CTAS, GuideCards } from "./GuideCards"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function FinanceCheck(_props: Readonly<IProps>) {
  return (
    <GuideCards
      guide="financeCheck"
      ctas={{ checkFinances: GUIDE_CTAS.financingCalculator }}
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { FinanceCheck }
