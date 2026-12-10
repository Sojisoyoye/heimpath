/**
 * Rental Move-In Guide Step Content
 * Guidance on Ubergabeprotokoll, Anmeldung, utilities, and GEZ
 */

import type { JourneyStep } from "@/models/journey"
import { GuideCards } from "./GuideCards"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function RentalMoveInGuide(_props: Readonly<IProps>) {
  return <GuideCards guide="rentalMoveInGuide" />
}

/******************************************************************************
                              Export
******************************************************************************/

export { RentalMoveInGuide }
