/**
 * Rental Application Guide Step Content
 * Guidance on SCHUFA, Selbstauskunft, application documents, and cover letters
 */

import type { JourneyStep } from "@/models/journey"
import { CoverLetterGenerator } from "./CoverLetterGenerator"
import { GuideCards } from "./GuideCards"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function RentalApplicationGuide(_props: Readonly<IProps>) {
  return (
    <GuideCards guide="rentalApplicationGuide">
      <CoverLetterGenerator />
    </GuideCards>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { RentalApplicationGuide }
