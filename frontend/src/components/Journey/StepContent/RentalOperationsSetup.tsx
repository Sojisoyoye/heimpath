/**
 * Rental Operations Setup Step Content
 * Guidance for lease preparation, tenant screening, utility accounting, and handover
 */

import type { JourneyStep } from "@/models/journey"
import { GuideCards } from "./GuideCards"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function RentalOperationsSetup(_props: Readonly<IProps>) {
  return <GuideCards guide="rentalOperationsSetup" />
}

/******************************************************************************
                              Export
******************************************************************************/

export { RentalOperationsSetup }
