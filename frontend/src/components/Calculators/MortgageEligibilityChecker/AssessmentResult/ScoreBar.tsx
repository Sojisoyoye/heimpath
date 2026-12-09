/**
 * Score Bar
 * One factor of the eligibility score with a progress bar.
 */

import { cn } from "@/common/utils"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  label: string
  score: number
  maxScore: number
}

/******************************************************************************
                              Constants
******************************************************************************/

const SCORE_BAR_COLORS = {
  high: "bg-green-500",
  medium: "bg-amber-500",
  low: "bg-red-500",
} as const

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Labelled score with a coloured bar. */
function ScoreBar(props: Readonly<IProps>) {
  const { label, score, maxScore } = props
  const pct = maxScore > 0 ? (score / maxScore) * 100 : 0
  const barColor =
    pct >= 70
      ? SCORE_BAR_COLORS.high
      : pct >= 40
        ? SCORE_BAR_COLORS.medium
        : SCORE_BAR_COLORS.low

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="font-medium">
          {score}/{maxScore}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full transition-all", barColor)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ScoreBar }
