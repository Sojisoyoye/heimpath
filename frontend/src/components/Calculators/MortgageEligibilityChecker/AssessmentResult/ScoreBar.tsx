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
                              Components
******************************************************************************/

/** Default component. Labelled score with an ink bar; red when weak. */
function ScoreBar(props: Readonly<IProps>) {
  const { label, score, maxScore } = props
  const pct = maxScore > 0 ? (score / maxScore) * 100 : 0
  // Under a third of the points is a real weakness in the application.
  const isWeak = pct < 34

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span
          className={cn(
            "font-medium tabular-nums",
            isWeak && "text-destructive",
          )}
        >
          {score}/{maxScore}
        </span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-border">
        <div
          className={cn(
            "h-full rounded-full transition-all",
            isWeak ? "bg-destructive" : "bg-foreground",
          )}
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
