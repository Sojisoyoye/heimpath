/**
 * Rental Tax Strategy Step Content
 * Guidance on rental income taxation, deductions, and depreciation in Germany
 */

import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import type { JourneyStep } from "@/models/journey"
import { GUIDE_CTAS, GuideCards } from "./GuideCards"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function RentalTaxStrategy(_props: Readonly<IProps>) {
  return (
    <GuideCards
      guide="rentalTaxStrategy"
      ctas={{ rentalIncomeTax: GUIDE_CTAS.taxAdvisor }}
    >
      <LegalDisclaimer variant="tax" layout="compact" />
    </GuideCards>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { RentalTaxStrategy }
