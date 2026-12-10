/**
 * Due Diligence and Offer Step Content
 * Document review zone + guidance on checks before submitting an offer
 */

import type { JourneyStep } from "@/models/journey"
import { useShowGuideActions } from "./GuideActionsContext"
import { GuideCards } from "./GuideCards"
import { StepDocumentReview } from "./StepDocumentReview"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function DueDiligenceAndOffer(props: Readonly<IProps>) {
  const { step } = props
  const showActions = useShowGuideActions()

  return (
    <GuideCards guide="dueDiligenceAndOffer">
      {showActions && <StepDocumentReview stepId={step.id} />}
    </GuideCards>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { DueDiligenceAndOffer }
