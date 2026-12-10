/**
 * Ownership Transfer Step Content
 * Guidance on the final Grundbuch transfer and property handover
 */

import type { JourneyStep } from "@/models/journey"
import { GuideCards } from "./GuideCards"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function OwnershipTransferGuide(_props: Readonly<IProps>) {
  return <GuideCards guide="ownershipTransferGuide" />
}

/******************************************************************************
                              Export
******************************************************************************/

export { OwnershipTransferGuide }
