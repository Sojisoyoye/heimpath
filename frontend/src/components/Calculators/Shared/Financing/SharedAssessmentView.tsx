/**
 * Shared Assessment View
 * Overall result of a shared financing assessment: likelihood, total score
 * and a coarse max-loan band. Inputs, factor scores, the exact estimate and
 * the document checklist are not part of the public view.
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { FinancingAssessmentPublic } from "@/models/calculator"
import { LikelihoodBadge } from "../../MortgageEligibilityChecker/AssessmentResult"
import { EstimateTile } from "../../MortgageEligibilityChecker/AssessmentResult/EstimateTile"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  assessment: FinancingAssessmentPublic
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Read-only assessment summary card. */
function SharedAssessmentView(props: Readonly<IProps>) {
  const { assessment } = props

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Assessment Result</CardTitle>
          <LikelihoodBadge
            score={assessment.totalScore}
            label={assessment.likelihoodLabel}
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="sm:max-w-xs">
          <EstimateTile
            label="Max Loan Estimate"
            value={assessment.maxLoanBand}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          The loan estimate is shown as a range on shared links.
        </p>
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedAssessmentView }
