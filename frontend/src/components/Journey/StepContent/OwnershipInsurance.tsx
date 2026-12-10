/**
 * Ownership Insurance Step Content
 * Guidance for securing essential property insurance coverage
 */

import type { JourneyStep } from "@/models/journey"
import { GuideCards } from "./GuideCards"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function OwnershipInsurance(_props: Readonly<IProps>) {
  return <GuideCards guide="ownershipInsurance" />
}

/******************************************************************************
                              Export
******************************************************************************/

export { OwnershipInsurance }
