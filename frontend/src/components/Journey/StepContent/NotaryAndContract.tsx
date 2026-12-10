/**
 * Notary and Contract Step Content
 * Guidance on reviewing the Kaufvertrag and working with the notary
 */

import { Clock, HelpCircle, UserCheck } from "lucide-react"

import type { JourneyStep } from "@/models/journey"
import { GuidanceCard } from "./GuidanceCard"
import { useShowGuideActions } from "./GuideActionsContext"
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
    <div className="space-y-4">
      <GuidanceCard
        title="Reviewing the draft contract (Kaufvertragsentwurf)"
        description="Take time to review the draft purchase contract (Kaufvertragsentwurf) before signing."
        items={[
          {
            icon: Clock,
            label: "Two weeks to review",
            detail:
              "When a company (e.g. a developer) sells to a private buyer, the notary usually sends the draft at least two weeks before signing (§17 BeurkG). For private sales, ask the notary for the same time.",
          },
          {
            icon: HelpCircle,
            label: "What to check",
            detail:
              "Verify purchase price, payment schedule, Auflassungsvormerkung (priority notice) commitment, included fixtures (Inventar), and handover date. Have a bilingual lawyer review unfamiliar clauses.",
          },
          {
            icon: UserCheck,
            label: "The notary's role",
            detail:
              "The Notar is a neutral party — their fee is fixed by law and they are not your advocate. You can ask them to explain clauses, but engage your own lawyer for advice on negotiating terms.",
          },
        ]}
        tip={
          showActions
            ? "Upload the Kaufvertragsentwurf below to get a translated summary and flag any unusual clauses for review."
            : undefined
        }
        ctaLabel="Find a property lawyer"
        ctaHref="/professionals"
        ctaSearch={{ type: "lawyer" }}
      />
      {showActions && <StepDocumentReview stepId={step.id} />}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { NotaryAndContract }
