/**
 * Notary and Contract Step Content
 * Guidance on reviewing the Kaufvertrag and working with the notary
 */

import type { JourneyStep } from "@/models/journey"
import { useShowGuideActions } from "./GuideActionsContext"
import { GUIDE_CTAS, GuideCards } from "./GuideCards"
import { StepDocumentReview } from "./StepDocumentReview"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function NotaryAndContract(props: Readonly<IProps>) {
  const { step } = props
  const showActions = useShowGuideActions()

  return (
    <GuideCards
      guide="notaryAndContract"
      ctas={{ reviewingDraftContract: GUIDE_CTAS.lawyer }}
    >
      {showActions && <StepDocumentReview stepId={step.id} />}
    </GuideCards>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { NotaryAndContract }
