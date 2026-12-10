/**
 * Documents Preparation Step Content
 * Guidance on gathering all personal and financial documents before making an offer
 */

import type { JourneyStep } from "@/models/journey"
import { GuideCards } from "./GuideCards"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function DocumentsPrep(_props: Readonly<IProps>) {
  return <GuideCards guide="documentsPrep" />
}

/******************************************************************************
                              Export
******************************************************************************/

export { DocumentsPrep }
