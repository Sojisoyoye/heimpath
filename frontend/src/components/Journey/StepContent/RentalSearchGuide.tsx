/**
 * Rental Search Guide Step Content
 * Guidance on apartment search portals, requirements, and what to look for
 */

import type { JourneyStep } from "@/models/journey"
import { GuideCards, SearchPortals } from "./GuideCards"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Constants
******************************************************************************/

const RENTAL_PORTALS = [
  "immoscout24",
  "immowelt",
  "immonet",
  "wgGesucht",
] as const

/******************************************************************************
                              Components
******************************************************************************/

function RentalSearchGuide(_props: Readonly<IProps>) {
  return (
    <GuideCards guide="rentalSearchGuide">
      <SearchPortals portals={RENTAL_PORTALS} />
    </GuideCards>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { RentalSearchGuide }
