/**
 * Ownership Registration Step Content
 * Guidance for completing the Grundbuch transfer, handover, and utility setup
 */

import type { JourneyStep } from "@/models/journey"
import { GUIDE_CTAS, GuideCards } from "./GuideCards"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function OwnershipRegistration(_props: Readonly<IProps>) {
  return (
    <GuideCards
      guide="ownershipRegistration"
      ctas={{ grundbuchTransfer: GUIDE_CTAS.notary }}
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { OwnershipRegistration }
