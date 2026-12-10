/**
 * Score Breakdown
 * All six factors of the eligibility score.
 */

import { CalculatorSubheading } from "../../common/CalculatorLayout"
import { ScoreBar } from "./ScoreBar"
import type { IAssessmentScores } from "./types"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  scores: IAssessmentScores
}

/******************************************************************************
                              Constants
******************************************************************************/

/** Score rows with their maximum points, in display order. */
const SCORE_ROWS: ReadonlyArray<{
  key: keyof IAssessmentScores
  label: string
  maxScore: number
}> = [
  { key: "employmentScore", label: "Employment type", maxScore: 20 },
  { key: "incomeRatioScore", label: "Debt-to-income", maxScore: 20 },
  { key: "downPaymentScore", label: "Down payment", maxScore: 20 },
  { key: "schufaScore", label: "SCHUFA rating", maxScore: 15 },
  { key: "residencyScore", label: "Residency status", maxScore: 15 },
  { key: "yearsBonusScore", label: "Employment tenure", maxScore: 10 },
]

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Score bar per factor. */
function ScoreBreakdown(props: Readonly<IProps>) {
  const { scores } = props

  return (
    <div className="space-y-3">
      <CalculatorSubheading>Score breakdown</CalculatorSubheading>
      {SCORE_ROWS.map((row) => (
        <ScoreBar
          key={row.key}
          label={row.label}
          score={scores[row.key]}
          maxScore={row.maxScore}
        />
      ))}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ScoreBreakdown }
