/**
 * Rental Landlord Law Step Content
 * Guidance on German Mietrecht, tenant protections, and landlord obligations
 */

import type { JourneyStep } from "@/models/journey"
import { GuideCards } from "./GuideCards"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function RentalLandlordLaw(_props: Readonly<IProps>) {
  return <GuideCards guide="rentalLandlordLaw" />
}

/******************************************************************************
                              Export
******************************************************************************/

export { RentalLandlordLaw }
