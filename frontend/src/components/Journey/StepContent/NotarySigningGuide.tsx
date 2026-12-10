/**
 * Notary Signing Step Content
 * Guidance on what to expect at the Notartermin (notary appointment)
 */

import type { JourneyStep } from "@/models/journey"
import { GuideCards } from "./GuideCards"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function NotarySigningGuide(_props: Readonly<IProps>) {
  return <GuideCards guide="notarySigningGuide" />
}

/******************************************************************************
                              Export
******************************************************************************/

export { NotarySigningGuide }
