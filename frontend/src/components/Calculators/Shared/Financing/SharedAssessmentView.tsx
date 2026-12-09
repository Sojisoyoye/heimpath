/**
 * Shared Assessment View
 * Score, estimates and document checklist of a shared financing assessment.
 * The applicant's inputs and the strengths / improvements advice are not
 * part of the public view.
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import type { FinancingAssessmentPublic } from "@/models/calculator"
import {
  DocumentChecklist,
  LikelihoodBadge,
  LoanEstimates,
  ScoreBreakdown,
} from "../../MortgageEligibilityChecker/AssessmentResult"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  assessment: FinancingAssessmentPublic
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Read-only assessment result card. */
function SharedAssessmentView(props: Readonly<IProps>) {
  const { assessment } = props

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Assessment Results</CardTitle>
          <LikelihoodBadge
            score={assessment.totalScore}
            label={assessment.likelihoodLabel}
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <ScoreBreakdown scores={assessment} />
        <Separator />
        <LoanEstimates estimates={assessment} />
        <Separator />
        <DocumentChecklist items={assessment.documentChecklist} />
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedAssessmentView }
