/**
 * Score Breakdown
 * All six factors of the eligibility score.
 */

import { useTranslation } from "react-i18next"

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

/**
 * Score rows with their maximum points, in display order. Labels are in
 * calculators.json (eligibility.scores, by key).
 */
const SCORE_ROWS: ReadonlyArray<{
  key: keyof IAssessmentScores
  maxScore: number
}> = [
  { key: "employmentScore", maxScore: 20 },
  { key: "incomeRatioScore", maxScore: 20 },
  { key: "downPaymentScore", maxScore: 20 },
  { key: "schufaScore", maxScore: 15 },
  { key: "residencyScore", maxScore: 15 },
  { key: "yearsBonusScore", maxScore: 10 },
]

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Score bar per factor. */
function ScoreBreakdown(props: Readonly<IProps>) {
  const { scores } = props
  const { t } = useTranslation("calculators")

  return (
    <div className="space-y-3">
      <CalculatorSubheading>
        {t("eligibility.scores.title")}
      </CalculatorSubheading>
      {SCORE_ROWS.map((row) => (
        <ScoreBar
          key={row.key}
          label={t(`eligibility.scores.${row.key}`)}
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
