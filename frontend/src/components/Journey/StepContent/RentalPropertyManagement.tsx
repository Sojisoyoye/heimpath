/**
 * Rental Property Management Step Content
 * Guidance on self-management vs Hausverwaltung and maintenance obligations
 */

import type { JourneyStep } from "@/models/journey"
import { GuideCards } from "./GuideCards"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function RentalPropertyManagement(_props: Readonly<IProps>) {
  return <GuideCards guide="rentalPropertyManagement" />
}

/******************************************************************************
                              Export
******************************************************************************/

export { RentalPropertyManagement }
