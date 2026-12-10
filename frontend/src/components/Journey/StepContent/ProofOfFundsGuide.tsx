/**
 * Proof of Funds Step Content
 * Guidance on preparing financial evidence for sellers and lenders
 */

import type { JourneyStep } from "@/models/journey"
import { GuideCards } from "./GuideCards"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function ProofOfFundsGuide(_props: Readonly<IProps>) {
  return <GuideCards guide="proofOfFundsGuide" />
}

/******************************************************************************
                              Export
******************************************************************************/

export { ProofOfFundsGuide }
