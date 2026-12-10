/**
 * Rental Yield Analysis Step Content
 * Guidance on calculating rental returns and assessing investment viability
 */

import type { JourneyStep } from "@/models/journey"
import { GuideCards } from "./GuideCards"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function RentalYieldAnalysis(_props: Readonly<IProps>) {
  return <GuideCards guide="rentalYieldAnalysis" />
}

/******************************************************************************
                              Export
******************************************************************************/

export { RentalYieldAnalysis }
